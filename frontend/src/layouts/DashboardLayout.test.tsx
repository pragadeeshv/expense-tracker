import { act, screen, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import DashboardLayout from './DashboardLayout';
import { connectSSE } from '../services/eventService';
import { renderWithProviders, signedInAs } from '../tests/test-utils';
import { admin, employee } from '../tests/fixtures';

jest.mock('../services/eventService');
const mockedConnect = jest.mocked(connectSSE);
let onConnect: (() => void) | undefined;

beforeEach(() => {
  mockedConnect.mockImplementation((_onEvent, _onError, connected) => {
    onConnect = connected;
    return { onopen: null } as unknown as EventSource;
  });
});

function renderLayout(user = employee) {
  return renderWithProviders(
    <Routes>
      <Route element={<DashboardLayout />}>
        <Route path="/dashboard" element={<p>Dashboard content</p>} />
      </Route>
      <Route path="/login" element={<p>Login page</p>} />
    </Routes>,
    { route: '/dashboard', preloadedState: { auth: signedInAs(user) } },
  );
}

const nav = () => screen.getAllByRole('navigation')[0];

describe('DashboardLayout', () => {
  it('renders the page inside the layout with user navigation only', () => {
    renderLayout(employee);

    expect(screen.getByText('Dashboard content')).toBeInTheDocument();
    expect(within(nav()).getAllByText('Expenses').length).toBeGreaterThan(0);
    expect(within(nav()).getAllByText('New Expense').length).toBeGreaterThan(0);
    expect(screen.queryByText('Approval Queue')).not.toBeInTheDocument();
    expect(screen.queryByText('User Management')).not.toBeInTheDocument();
  });

  it('shows admin-only navigation to admins', () => {
    renderLayout(admin);

    expect(screen.getAllByText('Approval Queue').length).toBeGreaterThan(0);
    expect(screen.getAllByText('User Management').length).toBeGreaterThan(0);
  });

  it('shows the real-time connection status in the header', async () => {
    renderLayout();

    expect(screen.getByRole('status', { name: /connecting/i })).toBeInTheDocument();
    act(() => onConnect?.());
    expect(await screen.findByRole('status', { name: /real-time updates active/i })).toBeInTheDocument();
  });

  it('logs out from the account menu', async () => {
    const { user, store } = renderLayout();

    await user.click(screen.getByText('JD'));
    await user.click(await screen.findByRole('menuitem', { name: /sign out/i }));

    expect(await screen.findByText('Login page')).toBeInTheDocument();
    expect(store.getState().auth.status).toBe('unauthenticated');
  });
});
