import { EventEmitter } from 'events';
import type { ExpenseStatus } from '@prisma/client';

// L-4: event shape now matches API_SPECIFICATION.md §9.1
export interface ExpenseEvent {
  expenseId: number;
  fromStatus: ExpenseStatus;
  toStatus: ExpenseStatus;
  employeeId: number;
  performedBy: number;
  timestamp: string; // ISO string
}

class ExpenseEventEmitter extends EventEmitter {}

export const expenseEventEmitter = new ExpenseEventEmitter();
export const EXPENSE_UPDATED_EVENT = 'expense:updated';
