import axios from 'axios';
import type { AxiosError } from 'axios';
import { env } from '../config/env';
import type { ApiErrorResponse } from '../types/api.types';

const TOKEN_KEY = 'expense_tracker_token';

const apiClient = axios.create({
  baseURL: env.apiBaseUrl,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

// Request interceptor — attach JWT directly from localStorage to avoid store circular dep
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor — handle 401 globally
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorResponse>) => {
    if (error.response?.status === 401) {
      // Clear token and redirect to login
      localStorage.removeItem(TOKEN_KEY);
      // Avoid importing the store here to prevent circular dependency.
      // The router / ProtectedRoute will catch the missing token on next render.
      window.location.href = '/login';
    }
    return Promise.reject(error);
  },
);

export default apiClient;
