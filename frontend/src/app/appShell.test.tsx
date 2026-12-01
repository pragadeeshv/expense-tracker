import { screen, waitFor } from '@testing-library/react';
import AppInit from './AppInit';
import ErrorBoundary from '../components/feedback/ErrorBoundary';
import NotFoundPage from '../features/NotFoundPage';
import { authService } from '../features/auth/authService';
import { renderWithProviders } from '../tests/test-utils';
import { employee, ok } from '../tests/fixtures';

jest.mock('../features/auth/authService');
const mockedAuth = jest.mocked(authService);

describe('AppInit', () => {
  it('restores the session from a stored token on startup', async () => {
    mockedAuth.getMe.mockResolvedValue(ok(employee) as never);
    const { store } = renderWithProviders(
      <AppInit>
        <p>app</p>
      </AppInit>,
      { preloadedState: { auth: { token: 'stored', user: null, status: 'idle' } } },
    );

    await waitFor(() => expect(store.getState().auth.status).toBe('authenticated'));
    expect(mockedAuth.getMe).toHaveBeenCalledTimes(1);
    expect(screen.getByText('app')).toBeInTheDocument();
  });

  it('does nothing without a stored token', () => {
    renderWithProviders(
      <AppInit>
        <p>app</p>
      </AppInit>,
      { preloadedState: { auth: { token: null, user: null, status: 'unauthenticated' } } },
    );
    expect(mockedAuth.getMe).not.toHaveBeenCalled();
  });
});

describe('ErrorBoundary', () => {
  let shouldThrow = true;
  function Bomb() {
    if (shouldThrow) throw new Error('boom');
    return <p>recovered</p>;
  }

  it('shows a fallback instead of a blank screen, and can retry', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const { user } = renderWithProviders(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>,
    );

    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    shouldThrow = false;
    await user.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByText('recovered')).toBeInTheDocument();
    consoleError.mockRestore();
  });
});

describe('NotFoundPage', () => {
  it('links back to the dashboard', async () => {
    const { user } = renderWithProviders(<NotFoundPage />, {
      route: '/nope',
      path: '/nope',
      extraRoutes: [{ path: '/dashboard', element: <p>Dashboard page</p> }],
    });

    await user.click(screen.getByRole('button'));

    expect(await screen.findByText('Dashboard page')).toBeInTheDocument();
  });
});
