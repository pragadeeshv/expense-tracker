/**
 * Contract tests: each service calls the HTTP method and path the backend
 * exposes (see backend/docs/API_SPECIFICATION.md). A mismatch here (e.g. PUT
 * vs PATCH) silently breaks a feature against the real API.
 */
import apiClient from './apiClient';
import { authService } from '../features/auth/authService';
import { expensesService } from '../features/expenses/expensesService';
import { approvalsService } from '../features/approvals/approvalsService';
import { dashboardService } from '../features/dashboard/dashboardService';
import { usersService } from '../features/users/usersService';

jest.mock('./apiClient', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
const http = jest.mocked(apiClient);

beforeEach(() => jest.clearAllMocks());

describe('API service contracts', () => {
  it('auth', () => {
    void authService.login({ email: 'a@b.c', password: 'x' });
    void authService.getMe();
    expect(http.post).toHaveBeenCalledWith('/auth/login', { email: 'a@b.c', password: 'x' });
    expect(http.get).toHaveBeenCalledWith('/auth/me');
  });

  it('expenses CRUD, submit and history', () => {
    void expensesService.list({ page: 2, status: 'DRAFT' });
    void expensesService.getById(7);
    void expensesService.create({ title: 't', department: 'd', category: 'c', amount: 1, expenseDate: '2026-11-01' });
    void expensesService.update(7, { title: 'new' });
    void expensesService.submit(7);
    void expensesService.delete(7);
    void expensesService.getHistory(7);

    expect(http.get).toHaveBeenCalledWith('/expenses', { params: { page: 2, status: 'DRAFT' } });
    expect(http.get).toHaveBeenCalledWith('/expenses/7');
    expect(http.post).toHaveBeenCalledWith('/expenses', expect.objectContaining({ title: 't' }));
    expect(http.patch).toHaveBeenCalledWith('/expenses/7', { title: 'new' });
    expect(http.post).toHaveBeenCalledWith('/expenses/7/submit');
    expect(http.delete).toHaveBeenCalledWith('/expenses/7');
    expect(http.get).toHaveBeenCalledWith('/expenses/7/history');
    expect(http.put).not.toHaveBeenCalled();
  });

  it('approvals', () => {
    void approvalsService.listPending({ page: 1 });
    void approvalsService.approve(9);
    void approvalsService.reject(9, { comments: 'no' });

    expect(http.get).toHaveBeenCalledWith('/expenses', { params: { status: 'APPROVAL_REQUIRED', page: 1 } });
    expect(http.post).toHaveBeenCalledWith('/expenses/9/approve', {});
    expect(http.post).toHaveBeenCalledWith('/expenses/9/reject', { comments: 'no' });
  });

  it('dashboard', () => {
    void dashboardService.getStats();
    expect(http.get).toHaveBeenCalledWith('/dashboard/stats');
  });

  it('users', () => {
    void usersService.list({ page: 1 });
    void usersService.getById(4);
    void usersService.update(4, { role: 'ADMIN' });

    expect(http.get).toHaveBeenCalledWith('/users', { params: { page: 1 } });
    expect(http.get).toHaveBeenCalledWith('/users/4');
    expect(http.patch).toHaveBeenCalledWith('/users/4', { role: 'ADMIN' });
    expect(http.put).not.toHaveBeenCalled();
  });
});
