import apiClient from '../../services/apiClient';
import type { ApiResponse, PaginatedResponse } from '../../types/api.types';
import type { ExpenseDTO } from '../../types/expense.types';
import type { HistoryEntryDTO } from '../../types/history.types';

export interface ListExpensesParams {
  page?: number;
  pageSize?: number;
  status?: string;
  department?: string;
  category?: string;
  priority?: string;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface CreateExpensePayload {
  title: string;
  department: string;
  category: string;
  amount: number;
  expenseDate: string;
  description?: string;
  priority?: 'LOW' | 'MEDIUM' | 'HIGH';
}

export interface UpdateExpensePayload extends Partial<CreateExpensePayload> {}

export interface SubmitExpensePayload {
  expenseId: number;
}

export const expensesService = {
  list: (params: ListExpensesParams = {}) =>
    apiClient.get<PaginatedResponse<ExpenseDTO>>('/expenses', { params }),

  getById: (id: number) =>
    apiClient.get<ApiResponse<ExpenseDTO>>(`/expenses/${id}`),

  create: (payload: CreateExpensePayload) =>
    apiClient.post<ApiResponse<ExpenseDTO>>('/expenses', payload),

  update: (id: number, payload: UpdateExpensePayload) =>
    apiClient.put<ApiResponse<ExpenseDTO>>(`/expenses/${id}`, payload),

  submit: (id: number) =>
    apiClient.post<ApiResponse<ExpenseDTO>>(`/expenses/${id}/submit`),

  delete: (id: number) =>
    apiClient.delete<ApiResponse<null>>(`/expenses/${id}`),

  getHistory: (id: number) =>
    apiClient.get<ApiResponse<HistoryEntryDTO[]>>(`/expenses/${id}/history`),
};
