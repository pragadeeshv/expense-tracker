import { screen, waitFor, within } from '@testing-library/react';
import UserManagementPage from './UserManagementPage';
import { usersService } from './usersService';
import { renderWithProviders, signedInAs } from '../../tests/test-utils';
import { admin, apiError, employee, makeMeta, ok, okPage } from '../../tests/fixtures';

jest.mock('./usersService');
const mocked = jest.mocked(usersService);

function renderPage() {
  return renderWithProviders(<UserManagementPage />, {
    route: '/admin/users',
    path: '/admin/users',
    preloadedState: { auth: signedInAs(admin) },
  });
}

const rowFor = (name: string) => screen.getByText(name).closest('tr') as HTMLElement;

beforeEach(() => {
  mocked.list.mockResolvedValue(okPage([employee, admin]) as never);
});

describe('UserManagementPage', () => {
  it('lists users from the API', async () => {
    renderPage();

    expect(await screen.findByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('admin@example.com')).toBeInTheDocument();
    expect(mocked.list).toHaveBeenCalledWith({ page: 1, pageSize: 15 });
  });

  it('searches by name or email', async () => {
    const { user } = renderPage();
    await screen.findByText('John Doe');

    await user.type(screen.getByPlaceholderText(/search by name or email/i), 'john{Enter}');

    await waitFor(() => expect(mocked.list).toHaveBeenLastCalledWith({ page: 1, pageSize: 15, search: 'john' }));
  });

  it("edits a user's role and status with PATCH-able fields only", async () => {
    mocked.update.mockResolvedValue(ok({ ...employee, role: 'ADMIN', status: 'INACTIVE' }) as never);
    const { user } = renderPage();
    await screen.findByText('John Doe');

    await user.click(within(rowFor('John Doe')).getByRole('button', { name: /edit/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('combobox', { name: /role/i }));
    await user.click(screen.getByRole('option', { name: 'Admin' }));
    await user.click(within(dialog).getByRole('combobox', { name: /status/i }));
    await user.click(screen.getByRole('option', { name: 'Inactive' }));
    await user.click(within(dialog).getByRole('button', { name: /save/i }));

    expect(mocked.update).toHaveBeenCalledWith(employee.id, { name: 'John Doe', role: 'ADMIN', status: 'INACTIVE' });
    expect(await screen.findByText('User updated')).toBeInTheDocument();
    await waitFor(() => expect(within(rowFor('John Doe')).getByText('ADMIN')).toBeInTheDocument());
  });

  it('shows the API error inside the edit dialog', async () => {
    mocked.update.mockRejectedValue(apiError(400, 'At least one field must be provided for update'));
    const { user } = renderPage();
    await screen.findByText('John Doe');

    await user.click(within(rowFor('John Doe')).getByRole('button', { name: /edit/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /save/i }));

    expect(await within(dialog).findByText('At least one field must be provided for update')).toBeInTheDocument();
  });

  it('shows the error when users cannot be loaded', async () => {
    mocked.list.mockRejectedValue(apiError(403, 'Insufficient permissions'));
    renderPage();

    expect(await screen.findByText('Insufficient permissions')).toBeInTheDocument();
  });

  it('pages through users', async () => {
    mocked.list.mockResolvedValue(okPage([employee, admin], makeMeta({ totalCount: 40, totalPages: 3 })) as never);
    const { user } = renderPage();
    await screen.findByText('John Doe');

    await user.click(screen.getByRole('button', { name: 'Go to page 2' }));

    await waitFor(() => expect(mocked.list).toHaveBeenLastCalledWith({ page: 2, pageSize: 15 }));
  });
});
