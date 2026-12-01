import type { ExpenseStatus } from './expense.types';

export interface RecentActivityItem {
  id: number;
  title: string;
  amount: number;
  status: ExpenseStatus;
  updated_at: string;
}

export interface DashboardStats {
  totalExpenses: number;
  totalAmount: number;
  byStatus: Record<ExpenseStatus, number>;
  byDepartment: Record<string, number>;
  pendingApprovals: number;
  recentActivity: RecentActivityItem[];
}
