import { screen } from '@testing-library/react';
import DashboardPage from './DashboardPage';
import { dashboardService } from './dashboardService';
import { renderWithProviders, signedInAs } from '../../tests/test-utils';
import { admin, apiError, dashboardStats, ok } from '../../tests/fixtures';

jest.mock('./dashboardService');
const mocked = jest.mocked(dashboardService);

function renderDashboard() {
  return renderWithProviders(<DashboardPage />, {
    route: '/dashboard',
    path: '/dashboard',
    preloadedState: { auth: signedInAs(admin) },
    extraRoutes: [
      { path: '/expenses', element: <p>Expenses page</p> },
      { path: '/expenses/:id', element: <p>Detail page</p> },
    ],
  });
}

describe('DashboardPage', () => {
  it('shows a loading state, then statistics computed by the backend', async () => {
    mocked.getStats.mockResolvedValue(ok(dashboardStats) as never);
    renderDashboard();

    expect(screen.getByText(/loading dashboard/i)).toBeInTheDocument();

    expect(await screen.findByText('Total Expenses')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.getByText(/45,250/)).toBeInTheDocument();
    expect(screen.getByText('Pending Approvals')).toBeInTheDocument();
    expect(screen.getByText('Expenses by Status')).toBeInTheDocument();
    expect(screen.getByText('Spending by Department')).toBeInTheDocument();
    expect(screen.getByText('Recent Activity')).toBeInTheDocument();
    expect(screen.getByText('Client Meeting Travel')).toBeInTheDocument();
    expect(mocked.getStats).toHaveBeenCalledTimes(1);
  });

  it('shows the API error when statistics cannot be loaded', async () => {
    mocked.getStats.mockRejectedValue(apiError(500, 'Database unavailable'));
    renderDashboard();

    expect(await screen.findByRole('alert')).toHaveTextContent('Database unavailable');
  });
});
