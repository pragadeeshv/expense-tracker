import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import AdminRoute from './AdminRoute';
import { renderWithProviders, signedInAs } from '../tests/test-utils';
import { admin, employee } from '../tests/fixtures';

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<p>Login page</p>} />
      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<p>Dashboard page</p>} />
      </Route>
      <Route element={<AdminRoute />}>
        <Route path="/admin/approvals" element={<p>Approval queue</p>} />
      </Route>
    </Routes>
  );
}

describe('ProtectedRoute', () => {
  it('redirects unauthenticated visitors to /login', () => {
    renderWithProviders(<AppRoutes />, {
      route: '/dashboard',
      preloadedState: { auth: { token: null, user: null, status: 'unauthenticated' } },
    });
    expect(screen.getByText('Login page')).toBeInTheDocument();
    expect(screen.queryByText('Dashboard page')).not.toBeInTheDocument();
  });

  it('shows a spinner while a stored token is being validated', () => {
    renderWithProviders(<AppRoutes />, {
      route: '/dashboard',
      preloadedState: { auth: { token: 'stored', user: null, status: 'idle' } },
    });
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('renders the page for a signed-in user', () => {
    renderWithProviders(<AppRoutes />, {
      route: '/dashboard',
      preloadedState: { auth: signedInAs(employee) },
    });
    expect(screen.getByText('Dashboard page')).toBeInTheDocument();
  });
});

describe('AdminRoute', () => {
  it('sends a normal user back to the dashboard', () => {
    renderWithProviders(<AppRoutes />, {
      route: '/admin/approvals',
      preloadedState: { auth: signedInAs(employee) },
    });
    expect(screen.getByText('Dashboard page')).toBeInTheDocument();
    expect(screen.queryByText('Approval queue')).not.toBeInTheDocument();
  });

  it('sends an unauthenticated visitor to /login', () => {
    renderWithProviders(<AppRoutes />, {
      route: '/admin/approvals',
      preloadedState: { auth: { token: null, user: null, status: 'unauthenticated' } },
    });
    expect(screen.getByText('Login page')).toBeInTheDocument();
  });

  it('lets an admin through', () => {
    renderWithProviders(<AppRoutes />, {
      route: '/admin/approvals',
      preloadedState: { auth: signedInAs(admin) },
    });
    expect(screen.getByText('Approval queue')).toBeInTheDocument();
  });
});
