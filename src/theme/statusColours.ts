import type { ExpenseStatus } from '../types/expense.types';

export interface StatusColour {
  background: string;
  text: string;
  label: string;
}

export const STATUS_COLOURS: Record<ExpenseStatus, StatusColour> = {
  DRAFT: { background: '#E0E0E0', text: '#616161', label: 'Draft' },
  SUBMITTED: { background: '#FFF3E0', text: '#E65100', label: 'Submitted' },
  PROCESSING: { background: '#E3F2FD', text: '#1565C0', label: 'Processing' },
  APPROVAL_REQUIRED: { background: '#FFF8E1', text: '#F57F17', label: 'Approval Required' },
  APPROVED: { background: '#E8F5E9', text: '#2E7D32', label: 'Approved' },
  REJECTED: { background: '#FFEBEE', text: '#C62828', label: 'Rejected' },
  COMPLETED: { background: '#E8F5E9', text: '#1B5E20', label: 'Completed' },
  FAILED: { background: '#FFEBEE', text: '#B71C1C', label: 'Failed' },
};
