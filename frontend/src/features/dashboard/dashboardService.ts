import apiClient from '../../services/apiClient';
import type { ApiResponse } from '../../types/api.types';
import type { DashboardStats } from '../../types/dashboard.types';

export const dashboardService = {
  getStats: () =>
    apiClient.get<ApiResponse<DashboardStats>>('/dashboard/stats'),
};
