import axios from 'axios';
import type { AxiosError } from 'axios';
import { env } from '../config/env';
import type { ApiErrorResponse } from '../types/api.types';

const apiClient = axios.create({
  baseURL: env.apiBaseUrl,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

// Request interceptor — token injection added in Phase 2
apiClient.interceptors.request.use((config) => {
  return config;
});

// Response interceptor — 401 handling added in Phase 2
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorResponse>) => {
    return Promise.reject(error);
  },
);

export default apiClient;
