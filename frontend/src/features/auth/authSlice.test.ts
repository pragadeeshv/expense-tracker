import { authService } from './authService';
import { fetchMeThunk, logout, setToken } from './authSlice';
import { makeStore, signedInAs } from '../../tests/test-utils';
import { apiError, employee, ok } from '../../tests/fixtures';

jest.mock('./authService');
const mockedAuth = jest.mocked(authService);

describe('authSlice', () => {
  it('rehydrates the user from a stored token', async () => {
    mockedAuth.getMe.mockResolvedValue(ok(employee) as never);
    const store = makeStore({ auth: { token: 'stored', user: null, status: 'idle' } });

    await store.dispatch(fetchMeThunk());

    expect(store.getState().auth.user).toEqual(employee);
    expect(store.getState().auth.status).toBe('authenticated');
  });

  it('drops an invalid stored token', async () => {
    localStorage.setItem('expense_tracker_token', 'stale');
    mockedAuth.getMe.mockRejectedValue(apiError(401, 'Invalid or expired token'));
    const store = makeStore({ auth: { token: 'stale', user: null, status: 'idle' } });

    await store.dispatch(fetchMeThunk());

    expect(store.getState().auth).toMatchObject({ token: null, user: null, status: 'unauthenticated' });
    expect(localStorage.getItem('expense_tracker_token')).toBeNull();
  });

  it('logout clears state and storage', () => {
    localStorage.setItem('expense_tracker_token', 'jwt');
    const store = makeStore({ auth: signedInAs(employee) });

    store.dispatch(logout());

    expect(store.getState().auth).toMatchObject({ token: null, user: null, status: 'unauthenticated' });
    expect(localStorage.getItem('expense_tracker_token')).toBeNull();
  });

  it('setToken persists the token', () => {
    const store = makeStore();
    store.dispatch(setToken('new-jwt'));
    expect(localStorage.getItem('expense_tracker_token')).toBe('new-jwt');
  });
});
