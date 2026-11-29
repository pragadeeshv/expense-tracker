import { EventEmitter } from 'events';
import type { ExpenseStatus } from '@prisma/client';

export interface ExpenseEvent {
  expenseId: number;
  status: ExpenseStatus;
  employeeId: number;
  performedBy: number;
  timestamp: string; // ISO string
}

class ExpenseEventEmitter extends EventEmitter {}

export const expenseEventEmitter = new ExpenseEventEmitter();
export const EXPENSE_UPDATED_EVENT = 'expense:updated';
