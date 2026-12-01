import type { ExpenseStatus } from './expense.types';

export interface ExpenseStatusChangeEvent {
  expenseId: number;
  fromStatus: ExpenseStatus;
  toStatus: ExpenseStatus;
  employeeId: number;
  performedBy: number;
  timestamp: string;
}
