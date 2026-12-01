import apiClient from '../../services/apiClient';
import type { ApiResponse, PaginatedResponse } from '../../types/api.types';
import type { UserDTO } from '../../types/user.types';

export interface UpdateUserPayload {
  name?: string;
  department?: string;
  status?: 'ACTIVE' | 'INACTIVE';
  role?: 'EMPLOYEE' | 'ADMIN';
}

export const usersService = {
  list: (params?: { page?: number; pageSize?: number; search?: string }) =>
    apiClient.get<PaginatedResponse<UserDTO>>('/users', { params }),

  getById: (id: number) =>
    apiClient.get<ApiResponse<UserDTO>>(`/users/${id}`),

  update: (id: number, payload: UpdateUserPayload) =>
    apiClient.put<ApiResponse<UserDTO>>(`/users/${id}`, payload),
};
