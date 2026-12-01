import { screen, waitFor } from '@testing-library/react';
import ExpenseDetailPage from './ExpenseDetailPage';
import { expensesService } from './expensesService';
import { renderWithProviders, signedInAs } from '../../tests/test-utils';
import { admin, apiError, employee, makeExpense, makeHistory, ok } from '../../tests/fixtures';

jest.mock('./expensesService');
const mocked = jest.mocked(expensesService);

const adminPerformer = { id: admin.id, name: admin.name, email: admin.email, role: 'ADMIN' as const };

function renderDetail() {
  return renderWithProviders(<ExpenseDetailPage />, {
    route: '/expenses/101',
    path: '/expenses/:id',
    preloadedState: { auth: signedInAs(employee) },
    extraRoutes: [{ path: '/expenses/:id/edit', element: <p>Edit page</p> }],
  });
}

describe('ExpenseDetailPage', () => {
  it('shows the expense, its status and the full workflow timeline with actors and comments', async () => {
    mocked.getById.mockResolvedValue(ok(makeExpense({ status: 'COMPLETED' })) as never);
    mocked.getHistory.mockResolvedValue(
      ok([
        makeHistory({ id: 1 }),
        makeHistory({ id: 2, fromStatus: 'DRAFT', toStatus: 'SUBMITTED', action: 'SUBMITTED' }),
        makeHistory({
          id: 3,
          fromStatus: 'APPROVAL_REQUIRED',
          toStatus: 'APPROVED',
          action: 'APPROVED',
          comments: 'Within travel policy',
          performedBy: admin.id,
          performer: adminPerformer,
        }),
      ]) as never,
    );

    renderDetail();

    expect(await screen.findByText('Expense #101')).toBeInTheDocument();
    expect(screen.getByText('Client Meeting Travel')).toBeInTheDocument();
    expect(screen.getAllByText(/completed/i).length).toBeGreaterThan(0);
    expect(screen.getByText('Workflow History')).toBeInTheDocument();
    expect(screen.getByText('CREATED')).toBeInTheDocument();
    expect(screen.getByText('APPROVED')).toBeInTheDocument();
    expect(screen.getByText(/Within travel policy/)).toBeInTheDocument();
    expect(screen.getByText(/Admin User ·/)).toBeInTheDocument();
    // Only drafts can be edited or submitted
    expect(screen.queryByRole('button', { name: /submit for approval/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /edit/i })).not.toBeInTheDocument();
  });

  it('submits a draft and shows the status the backend returns', async () => {
    mocked.getById.mockResolvedValue(ok(makeExpense({ status: 'DRAFT' })) as never);
    mocked.getHistory
      .mockResolvedValueOnce(ok([makeHistory()]) as never)
      .mockResolvedValue(
        ok([
          makeHistory(),
          makeHistory({ id: 2, fromStatus: 'PROCESSING', toStatus: 'APPROVAL_REQUIRED', action: 'APPROVAL_REQUESTED' }),
        ]) as never,
      );
    mocked.submit.mockResolvedValue(ok(makeExpense({ status: 'APPROVAL_REQUIRED' })) as never);
    const { user, store } = renderDetail();

    await user.click(await screen.findByRole('button', { name: /submit for approval/i }));

    expect(mocked.submit).toHaveBeenCalledWith(101);
    expect(await screen.findByText('APPROVAL_REQUESTED')).toBeInTheDocument();
    expect(screen.getAllByText(/approval required/i).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /submit for approval/i })).not.toBeInTheDocument();
    expect(store.getState().expenses.items[0].status).toBe('APPROVAL_REQUIRED');
  });

  it('keeps the draft and reports the error when submit fails', async () => {
    mocked.getById.mockResolvedValue(ok(makeExpense({ status: 'DRAFT' })) as never);
    mocked.getHistory.mockResolvedValue(ok([makeHistory()]) as never);
    mocked.submit.mockRejectedValue(apiError(409, 'Cannot transition from SUBMITTED to SUBMITTED', 'CONFLICT'));
    const { user } = renderDetail();

    await user.click(await screen.findByRole('button', { name: /submit for approval/i }));

    expect(await screen.findByText('Cannot transition from SUBMITTED to SUBMITTED')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /submit for approval/i })).toBeEnabled(),
    );
  });

  it('opens the edit page for a draft', async () => {
    mocked.getById.mockResolvedValue(ok(makeExpense({ status: 'DRAFT' })) as never);
    mocked.getHistory.mockResolvedValue(ok([makeHistory()]) as never);
    const { user } = renderDetail();

    await user.click(await screen.findByRole('button', { name: /edit/i }));

    expect(await screen.findByText('Edit page')).toBeInTheDocument();
  });

  it('shows an error for an expense the user may not see', async () => {
    mocked.getById.mockRejectedValue(apiError(403, 'You can only access your own expenses', 'FORBIDDEN'));
    mocked.getHistory.mockRejectedValue(apiError(403, 'Access denied', 'FORBIDDEN'));
    renderDetail();

    expect(await screen.findByRole('alert')).toHaveTextContent('You can only access your own expenses');
  });
});
