import { act, screen, waitFor, within } from '@testing-library/react';
import { liveEventReceived } from '../expenses/expensesSlice';
import type { ExpenseStatusChangeEvent } from '../../types/sse.types';
import ApprovalsPage from './ApprovalsPage';
import { approvalsService } from './approvalsService';
import { renderWithProviders, signedInAs } from '../../tests/test-utils';
import { admin, apiError, makeExpense, makeMeta, ok, okPage } from '../../tests/fixtures';

jest.mock('./approvalsService');
const mocked = jest.mocked(approvalsService);

const pending = [
  makeExpense({ id: 201, title: 'Conference Travel', amount: 12500, status: 'APPROVAL_REQUIRED' }),
  makeExpense({ id: 202, title: 'Team Offsite', amount: 30000, status: 'APPROVAL_REQUIRED' }),
];

function renderQueue() {
  return renderWithProviders(<ApprovalsPage />, {
    route: '/admin/approvals',
    path: '/admin/approvals',
    preloadedState: { auth: signedInAs(admin) },
    extraRoutes: [{ path: '/expenses/:id', element: <p>Detail page</p> }],
  });
}

const rowFor = (title: string) => screen.getByText(title).closest('tr') as HTMLElement;

beforeEach(() => {
  mocked.listPending.mockResolvedValue(okPage(pending) as never);
});

describe('ApprovalsPage', () => {
  it('lists expenses awaiting approval from the backend', async () => {
    renderQueue();

    expect(await screen.findByText('Conference Travel')).toBeInTheDocument();
    expect(screen.getByText('Team Offsite')).toBeInTheDocument();
    expect(mocked.listPending).toHaveBeenCalledWith({ page: 1, pageSize: 15 });
  });

  it('approves an expense with an optional comment and refreshes the queue', async () => {
    mocked.approve.mockResolvedValue(ok(makeExpense({ id: 201, status: 'COMPLETED' })) as never);
    const { user } = renderQueue();
    await screen.findByText('Conference Travel');

    await user.click(within(rowFor('Conference Travel')).getByRole('button', { name: /approve/i }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/comments/i), 'Within policy');
    mocked.listPending.mockResolvedValue(okPage([pending[1]]) as never);
    await user.click(within(dialog).getByRole('button', { name: /^approve$/i }));

    expect(mocked.approve).toHaveBeenCalledWith(201, { comments: 'Within policy' });
    expect(await screen.findByText('Expense approved')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Conference Travel')).not.toBeInTheDocument());
  });

  it('requires a reason before rejecting', async () => {
    const { user } = renderQueue();
    await screen.findByText('Team Offsite');

    await user.click(within(rowFor('Team Offsite')).getByRole('button', { name: /reject/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /^reject$/i }));

    expect(await within(dialog).findByText(/a reason is required/i)).toBeInTheDocument();
    expect(mocked.reject).not.toHaveBeenCalled();
  });

  it('rejects with the given reason', async () => {
    mocked.reject.mockResolvedValue(ok(makeExpense({ id: 202, status: 'REJECTED' })) as never);
    const { user } = renderQueue();
    await screen.findByText('Team Offsite');

    await user.click(within(rowFor('Team Offsite')).getByRole('button', { name: /reject/i }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/reason/i), 'Over budget');
    await user.click(within(dialog).getByRole('button', { name: /^reject$/i }));

    expect(mocked.reject).toHaveBeenCalledWith(202, { comments: 'Over budget' });
    expect(await screen.findByText('Expense rejected')).toBeInTheDocument();
  });

  it('shows the backend error, e.g. when an admin tries to approve their own expense', async () => {
    mocked.approve.mockRejectedValue(apiError(403, 'Cannot approve your own expense', 'FORBIDDEN'));
    const { user } = renderQueue();
    await screen.findByText('Conference Travel');

    await user.click(within(rowFor('Conference Travel')).getByRole('button', { name: /approve/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /^approve$/i }));

    expect(await screen.findByText('Cannot approve your own expense')).toBeInTheDocument();
  });

  describe('live updates', () => {
    const liveEvent = (overrides: Partial<ExpenseStatusChangeEvent>): ExpenseStatusChangeEvent => ({
      expenseId: 203,
      fromStatus: 'DRAFT',
      toStatus: 'APPROVAL_REQUIRED',
      employeeId: 1,
      performedBy: 1,
      timestamp: '2026-11-10T10:00:00.000Z',
      ...overrides,
    });

    it('shows a newly submitted expense without a manual refresh', async () => {
      const { store } = renderQueue();
      await screen.findByText('Conference Travel');
      mocked.listPending.mockResolvedValue(
        okPage([...pending, makeExpense({ id: 203, title: 'New Laptop', status: 'APPROVAL_REQUIRED' })]) as never,
      );

      act(() => {
        store.dispatch(liveEventReceived(liveEvent({})));
      });

      expect(await screen.findByText('New Laptop')).toBeInTheDocument();
      // Silent refresh: the existing rows stay visible (no full-page spinner)
      expect(screen.getByText('Conference Travel')).toBeInTheDocument();
      expect(mocked.listPending).toHaveBeenCalledTimes(2);
    });

    it("removes an expense another admin has already decided", async () => {
      const { store } = renderQueue();
      await screen.findByText('Conference Travel');
      mocked.listPending.mockResolvedValue(okPage([pending[1]]) as never);

      act(() => {
        store.dispatch(liveEventReceived(liveEvent({ expenseId: 201, fromStatus: 'APPROVAL_REQUIRED', toStatus: 'COMPLETED' })));
      });

      await waitFor(() => expect(screen.queryByText('Conference Travel')).not.toBeInTheDocument());
    });

    it('ignores changes that do not affect the queue', async () => {
      const { store } = renderQueue();
      await screen.findByText('Conference Travel');

      act(() => {
        store.dispatch(liveEventReceived(liveEvent({ fromStatus: 'DRAFT', toStatus: 'COMPLETED' })));
      });

      expect(mocked.listPending).toHaveBeenCalledTimes(1);
    });
  });

  it('shows an empty state when nothing is pending', async () => {
    mocked.listPending.mockResolvedValue(okPage([]) as never);
    renderQueue();

    expect(await screen.findByText(/no expenses awaiting approval/i)).toBeInTheDocument();
  });

  it('shows the error when the queue cannot be loaded', async () => {
    mocked.listPending.mockRejectedValue(apiError(403, 'Insufficient permissions', 'FORBIDDEN'));
    renderQueue();

    expect(await screen.findByText('Insufficient permissions')).toBeInTheDocument();
  });

  it('pages through a long queue', async () => {
    mocked.listPending.mockResolvedValue(okPage(pending, makeMeta({ totalCount: 40, totalPages: 3 })) as never);
    const { user } = renderQueue();
    await screen.findByText('Conference Travel');

    await user.click(screen.getByRole('button', { name: 'Go to page 2' }));

    await waitFor(() => expect(mocked.listPending).toHaveBeenLastCalledWith({ page: 2, pageSize: 15 }));
  });
});
