import type { ExpenseStatus } from '../types/expense.types';

export const EXPENSE_STATUSES: ExpenseStatus[] = [
  'DRAFT',
  'SUBMITTED',
  'PROCESSING',
  'APPROVAL_REQUIRED',
  'APPROVED',
  'REJECTED',
  'COMPLETED',
  'FAILED',
];

export const STATUS_LABELS: Record<ExpenseStatus, string> = {
  DRAFT: 'Draft',
  SUBMITTED: 'Submitted',
  PROCESSING: 'Processing',
  APPROVAL_REQUIRED: 'Approval Required',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  COMPLETED: 'Completed',
  FAILED: 'Failed',
};
