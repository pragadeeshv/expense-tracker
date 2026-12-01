import { screen, waitFor } from '@testing-library/react';
import LoginPage from './LoginPage';
import { authService } from './authService';
import { renderWithProviders } from '../../tests/test-utils';
import { admin, apiError, employee, ok } from '../../tests/fixtures';

jest.mock('./authService');
const mockedAuth = jest.mocked(authService);

const routes = [
  { path: '/dashboard', element: <p>Dashboard page</p> },
  { path: '/admin/approvals', element: <p>Approval queue</p> },
];

function renderLogin() {
  return renderWithProviders(<LoginPage />, {
    route: '/login',
    path: '/login',
    preloadedState: { auth: { token: null, user: null, status: 'unauthenticated', error: null } },
    extraRoutes: routes,
  });
}

describe('LoginPage', () => {
  it('validates email and password before calling the API', async () => {
    const { user } = renderLogin();

    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(mockedAuth.login).not.toHaveBeenCalled();
  });

  it('logs a user in, stores the token and goes to the dashboard', async () => {
    mockedAuth.login.mockResolvedValue(ok({ token: 'jwt-123', user: employee }) as never);
    const { user, store } = renderLogin();

    await user.type(screen.getByLabelText(/email/i), 'john@example.com');
    await user.type(screen.getByLabelText(/password/i), 'password123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Dashboard page')).toBeInTheDocument();
    expect(mockedAuth.login).toHaveBeenCalledWith({ email: 'john@example.com', password: 'password123' });
    expect(store.getState().auth.status).toBe('authenticated');
    expect(localStorage.getItem('expense_tracker_token')).toBe('jwt-123');
  });

  it('sends an admin to the approval queue', async () => {
    mockedAuth.login.mockResolvedValue(ok({ token: 'jwt-admin', user: admin }) as never);
    const { user } = renderLogin();

    await user.type(screen.getByLabelText(/email/i), 'admin@example.com');
    await user.type(screen.getByLabelText(/password/i), 'admin123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Approval queue')).toBeInTheDocument();
  });

  it('shows the API error for invalid credentials and stays on the page', async () => {
    mockedAuth.login.mockRejectedValue(apiError(401, 'Invalid email or password', 'UNAUTHORIZED'));
    const { user, store } = renderLogin();

    await user.type(screen.getByLabelText(/email/i), 'john@example.com');
    await user.type(screen.getByLabelText(/password/i), 'wrong');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(screen.queryByText('Dashboard page')).not.toBeInTheDocument();
    await waitFor(() => expect(store.getState().auth.status).toBe('unauthenticated'));
    expect(localStorage.getItem('expense_tracker_token')).toBeNull();
  });
});
