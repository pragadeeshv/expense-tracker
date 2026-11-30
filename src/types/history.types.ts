import type { ExpenseStatus } from './expense.types';
import type { UserRole } from './user.types';

export interface HistoryPerformer {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

export interface HistoryEntryDTO {
  id: number;
  expenseId: number;
  fromStatus: ExpenseStatus | null;
  toStatus: ExpenseStatus;
  action: string;
  comments: string | null;
  performedBy: number;
  createdAt: string;
  performer: HistoryPerformer;
}
