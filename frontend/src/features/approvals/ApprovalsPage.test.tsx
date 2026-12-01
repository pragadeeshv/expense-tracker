import { screen, waitFor, within } from '@testing-library/react';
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
