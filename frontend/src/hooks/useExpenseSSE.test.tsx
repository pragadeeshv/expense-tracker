import { act, screen, waitFor } from '@testing-library/react';
import { useExpenseSSE } from './useExpenseSSE';
import { connectSSE, disconnectSSE } from '../services/eventService';
import { expensesService } from '../features/expenses/expensesService';
import { renderWithProviders, signedInAs } from '../tests/test-utils';
import { employee, makeExpense, ok } from '../tests/fixtures';
import type { ExpenseStatusChangeEvent } from '../types/sse.types';

jest.mock('../services/eventService');
jest.mock('../features/expenses/expensesService');
const mockedConnect = jest.mocked(connectSSE);
const mockedService = jest.mocked(expensesService);

function ConnectionProbe() {
  const { connectionState } = useExpenseSSE();
  return <p>state: {connectionState}</p>;
}

type Handlers = Parameters<typeof connectSSE>;
let handlers: { onEvent: Handlers[0]; onError?: Handlers[1]; onConnect?: Handlers[2] };
let fakeSource: { onopen: (() => void) | null };

beforeEach(() => {
  fakeSource = { onopen: null };
  mockedConnect.mockImplementation((onEvent, onError, onConnect) => {
    handlers = { onEvent, onError, onConnect };
    return fakeSource as unknown as EventSource;
  });
});

const event: ExpenseStatusChangeEvent = {
  expenseId: 101,
  fromStatus: 'APPROVAL_REQUIRED',
  toStatus: 'COMPLETED',
  employeeId: employee.id,
  performedBy: 3,
  timestamp: '2026-11-10T10:00:00.000Z',
};

describe('useExpenseSSE', () => {
  it('does not connect when signed out', () => {
    renderWithProviders(<ConnectionProbe />, {
      preloadedState: { auth: { token: null, user: null, status: 'unauthenticated' } },
    });
    expect(mockedConnect).not.toHaveBeenCalled();
    expect(screen.getByText('state: disconnected')).toBeInTheDocument();
  });

  it('connects when signed in and tracks the connection state', async () => {
    renderWithProviders(<ConnectionProbe />, { preloadedState: { auth: signedInAs(employee) } });

    expect(mockedConnect).toHaveBeenCalledTimes(1);
    expect(screen.getByText('state: connecting')).toBeInTheDocument();

    act(() => handlers.onConnect?.());
    expect(await screen.findByText('state: connected')).toBeInTheDocument();

    act(() => handlers.onError?.(new Event('error')));
    expect(await screen.findByText('state: error')).toBeInTheDocument();
  });

  it('updates the expense in the store and notifies the user without a refresh', async () => {
    mockedService.getById.mockResolvedValue(ok(makeExpense({ id: 101, status: 'COMPLETED' })) as never);
    const { store } = renderWithProviders(<ConnectionProbe />, {
      preloadedState: {
        auth: signedInAs(employee),
        expenses: { items: [makeExpense({ id: 101, status: 'APPROVAL_REQUIRED' })] },
      },
    });

    act(() => handlers.onEvent(event));

    expect(store.getState().expenses.items[0].status).toBe('COMPLETED');
    expect(await screen.findByText('Expense #101 status changed to Completed')).toBeInTheDocument();
    await waitFor(() => expect(mockedService.getById).toHaveBeenCalledWith(101));
  });

  it('closes the connection on unmount', () => {
    const { unmount } = renderWithProviders(<ConnectionProbe />, {
      preloadedState: { auth: signedInAs(employee) },
    });

    unmount();

    expect(disconnectSSE).toHaveBeenCalledWith(fakeSource);
  });
});
