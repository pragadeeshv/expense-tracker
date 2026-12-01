import apiClient from '../../services/apiClient';
import type { ApiResponse } from '../../types/api.types';
import type { UserDTO } from '../../types/user.types';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: UserDTO;
}

export const authService = {
  login: (payload: LoginPayload) =>
    apiClient.post<ApiResponse<LoginResponse>>('/auth/login', payload),

  getMe: () =>
    apiClient.get<ApiResponse<UserDTO>>('/auth/me'),
};
