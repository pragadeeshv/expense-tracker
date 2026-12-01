import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios';
import { AxiosError } from 'axios';
import apiClient from './apiClient';
import { currentPath, redirectToLogin } from './navigation';

jest.mock('./navigation');
const mockedRedirect = jest.mocked(redirectToLogin);

const TOKEN_KEY = 'expense_tracker_token';

/** Makes every request fail with the given HTTP status. */
function respondWith(status: number): jest.Mock {
  const adapter = jest.fn((config: InternalAxiosRequestConfig) =>
    Promise.reject(
      new AxiosError('Request failed', String(status), config, null, {
        status,
        statusText: '',
        headers: {},
        config,
        data: { success: false, error: { code: 'UNAUTHORIZED', message: 'Unauthorized' } },
      }),
    ),
  );
  apiClient.defaults.adapter = adapter as unknown as AxiosAdapter;
  return adapter;
}

describe('apiClient', () => {
  beforeEach(() => {
    jest.mocked(currentPath).mockReturnValue('/expenses');
    mockedRedirect.mockClear();
  });

  it('attaches the stored JWT as a Bearer token', async () => {
    localStorage.setItem(TOKEN_KEY, 'abc.def.ghi');
    const adapter = jest.fn((config: InternalAxiosRequestConfig) =>
      Promise.resolve({ data: {}, status: 200, statusText: 'OK', headers: {}, config }),
    );
    apiClient.defaults.adapter = adapter as unknown as AxiosAdapter;

    await apiClient.get('/expenses');

    const sent = adapter.mock.calls[0][0] as InternalAxiosRequestConfig;
    expect(sent.headers.Authorization).toBe('Bearer abc.def.ghi');
  });

  it('on 401 from an expired session, clears the token and redirects to /login', async () => {
    localStorage.setItem(TOKEN_KEY, 'expired');
    respondWith(401);

    await expect(apiClient.get('/expenses')).rejects.toBeInstanceOf(AxiosError);

    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(mockedRedirect).toHaveBeenCalledTimes(1);
  });

  it('on 401 from the login request itself, does not redirect (so the error can be shown)', async () => {
    respondWith(401);

    await expect(apiClient.post('/auth/login', {})).rejects.toBeInstanceOf(AxiosError);

    expect(mockedRedirect).not.toHaveBeenCalled();
  });

  it('does not redirect again when already on /login', async () => {
    jest.mocked(currentPath).mockReturnValue('/login');
    respondWith(401);

    await expect(apiClient.get('/auth/me')).rejects.toBeInstanceOf(AxiosError);

    expect(mockedRedirect).not.toHaveBeenCalled();
  });

  it('passes other errors (e.g. 403) through without logging out', async () => {
    localStorage.setItem(TOKEN_KEY, 'valid');
    respondWith(403);

    await expect(apiClient.post('/expenses/1/approve', {})).rejects.toBeInstanceOf(AxiosError);

    expect(localStorage.getItem(TOKEN_KEY)).toBe('valid');
    expect(mockedRedirect).not.toHaveBeenCalled();
  });
});
