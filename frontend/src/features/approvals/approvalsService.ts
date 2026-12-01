import apiClient from '../../services/apiClient';
import type { ApiResponse, PaginatedResponse } from '../../types/api.types';
import type { ExpenseDTO } from '../../types/expense.types';

export interface ApprovePayload {
  comments?: string;
}

export interface RejectPayload {
  comments: string;
}

export const approvalsService = {
  /** List expenses that require admin approval (APPROVAL_REQUIRED status) */
  listPending: (params?: { page?: number; pageSize?: number }) =>
    apiClient.get<PaginatedResponse<ExpenseDTO>>('/expenses', {
      params: { status: 'APPROVAL_REQUIRED', ...params },
    }),

  approve: (id: number, payload: ApprovePayload = {}) =>
    apiClient.post<ApiResponse<ExpenseDTO>>(`/expenses/${id}/approve`, payload),

  reject: (id: number, payload: RejectPayload) =>
    apiClient.post<ApiResponse<ExpenseDTO>>(`/expenses/${id}/reject`, payload),
};
