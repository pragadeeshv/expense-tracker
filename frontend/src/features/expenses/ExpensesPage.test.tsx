import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import ExpensesPage from './ExpensesPage';
import { expensesService } from './expensesService';
import { renderWithProviders, signedInAs } from '../../tests/test-utils';
import { apiError, employee, makeExpense, makeMeta, okPage } from '../../tests/fixtures';

jest.mock('./expensesService');
const mocked = jest.mocked(expensesService);

const expenses = [
  makeExpense({ id: 101, title: 'Client Meeting Travel', status: 'DRAFT' }),
  makeExpense({ id: 102, title: 'Team Dinner', amount: 8750, category: 'Food', status: 'APPROVAL_REQUIRED' }),
];

function renderPage() {
  return renderWithProviders(<ExpensesPage />, {
    route: '/expenses',
    path: '/expenses',
    preloadedState: { auth: signedInAs(employee) },
    extraRoutes: [
      { path: '/expenses/:id', element: <p>Detail page</p> },
      { path: '/expenses/new', element: <p>New expense page</p> },
    ],
  });
}

/** Query params of the most recent list request. */
const lastParams = () => mocked.list.mock.calls.at(-1)?.[0];

async function choose(user: UserEvent, label: RegExp, option: string) {
  await user.click(screen.getByRole('combobox', { name: label }));
  await user.click(within(screen.getByRole('listbox')).getByRole('option', { name: option }));
}

beforeEach(() => {
  mocked.list.mockResolvedValue(okPage(expenses) as never);
});

describe('ExpensesPage', () => {
  it('loads expenses from the API and shows them with their ID and status', async () => {
    renderPage();

    expect(await screen.findByText('Client Meeting Travel')).toBeInTheDocument();
    expect(screen.getByText('Team Dinner')).toBeInTheDocument();
    expect(screen.getByText('#101')).toBeInTheDocument();
    expect(screen.getByText(/approval required/i)).toBeInTheDocument();
    expect(lastParams()).toMatchObject({ page: 1, pageSize: 10, sortBy: 'created_at', sortOrder: 'desc' });
  });

  it('sends the search term to the backend', async () => {
    const { user } = renderPage();
    await screen.findByText('Team Dinner');

    await user.type(screen.getByPlaceholderText(/search expenses/i), 'dinner');

    await waitFor(() => expect(lastParams()).toMatchObject({ search: 'dinner', page: 1 }));
  });

  it('sends status, department, category and priority filters to the backend', async () => {
    const { user } = renderPage();
    await screen.findByText('Team Dinner');

    await choose(user, /status/i, 'Approval Required');
    await choose(user, /department/i, 'Sales');
    await choose(user, /category/i, 'Food');
    await choose(user, /priority/i, 'HIGH');

    await waitFor(() =>
      expect(lastParams()).toMatchObject({
        status: 'APPROVAL_REQUIRED',
        department: 'Sales',
        category: 'Food',
        priority: 'HIGH',
      }),
    );
  });

  it('sends the expense date range to the backend', async () => {
    renderPage();
    await screen.findByText('Team Dinner');

    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-11-01' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-11-30' } });

    await waitFor(() => expect(lastParams()).toMatchObject({ startDate: '2026-11-01', endDate: '2026-11-30' }));
  });

  it('clears all filters', async () => {
    const { user } = renderPage();
    await screen.findByText('Team Dinner');
    await choose(user, /category/i, 'Food');
    await waitFor(() => expect(lastParams()).toMatchObject({ category: 'Food' }));

    await user.click(screen.getByRole('button', { name: /clear/i }));

    await waitFor(() => expect(lastParams()).not.toHaveProperty('category'));
  });

  it('sorts by a column and toggles the direction', async () => {
    const { user } = renderPage();
    await screen.findByText('Team Dinner');

    await user.click(screen.getByRole('button', { name: 'Amount' }));
    await waitFor(() => expect(lastParams()).toMatchObject({ sortBy: 'amount', sortOrder: 'desc' }));

    await user.click(screen.getByRole('button', { name: 'Amount' }));
    await waitFor(() => expect(lastParams()).toMatchObject({ sortBy: 'amount', sortOrder: 'asc' }));
  });

  it('requests the next page from the backend', async () => {
    mocked.list.mockResolvedValue(okPage(expenses, makeMeta({ totalCount: 25, totalPages: 3 })) as never);
    const { user } = renderPage();
    await screen.findByText('Team Dinner');

    await user.click(screen.getByRole('button', { name: 'Go to page 2' }));

    await waitFor(() => expect(lastParams()).toMatchObject({ page: 2 }));
  });

  it('shows an empty state when nothing matches', async () => {
    mocked.list.mockResolvedValue(okPage([]) as never);
    renderPage();

    expect(await screen.findByText(/no expenses/i)).toBeInTheDocument();
  });

  it('shows the API error when loading fails', async () => {
    mocked.list.mockRejectedValue(apiError(500, 'Something went wrong on our side'));
    renderPage();

    expect(await screen.findByText('Something went wrong on our side')).toBeInTheDocument();
  });

  it('deletes a draft after confirmation', async () => {
    mocked.delete.mockResolvedValue({ data: { success: true, data: null } } as never);
    const { user } = renderPage();
    await screen.findByText('Client Meeting Travel');

    const draftRow = screen.getByText('Client Meeting Travel').closest('tr') as HTMLElement;
    await user.click(within(draftRow).getByRole('button', { name: /delete/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /delete/i }));

    await waitFor(() => expect(mocked.delete).toHaveBeenCalledWith(101));
    await waitFor(() => expect(screen.queryByText('Client Meeting Travel')).not.toBeInTheDocument());
  });
});
