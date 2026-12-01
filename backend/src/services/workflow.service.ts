import { ExpenseStatus } from '@prisma/client';
import { ConflictError } from '../errors/app-error';

// Valid transitions - REJECTED is terminal (no transitions out in MVP)
const TRANSITIONS: Record<ExpenseStatus, ExpenseStatus[]> = {
  [ExpenseStatus.DRAFT]: [ExpenseStatus.SUBMITTED],
  [ExpenseStatus.SUBMITTED]: [ExpenseStatus.PROCESSING],
  [ExpenseStatus.PROCESSING]: [ExpenseStatus.APPROVED, ExpenseStatus.APPROVAL_REQUIRED, ExpenseStatus.FAILED],
  [ExpenseStatus.APPROVAL_REQUIRED]: [ExpenseStatus.APPROVED, ExpenseStatus.REJECTED],
  [ExpenseStatus.APPROVED]: [ExpenseStatus.COMPLETED],
  [ExpenseStatus.REJECTED]: [],   // Terminal in MVP
  [ExpenseStatus.COMPLETED]: [],  // Terminal
  [ExpenseStatus.FAILED]: [],     // Terminal
};

export function assertTransition(from: ExpenseStatus, to: ExpenseStatus): void {
  const allowed = TRANSITIONS[from];
  if (!allowed.includes(to)) {
    throw new ConflictError(`Cannot transition from ${from} to ${to}`);
  }
}

export interface HistoryEntry {
  from_status: ExpenseStatus | null;
  to_status: ExpenseStatus;
  action: string;
  performed_by: number;
  comments?: string;
}

export function buildAutoApprovalHistory(userId: number, systemActorId: number): HistoryEntry[] {
  return [
    { from_status: ExpenseStatus.DRAFT,      to_status: ExpenseStatus.SUBMITTED,         action: 'SUBMITTED',          performed_by: userId },
    { from_status: ExpenseStatus.SUBMITTED,  to_status: ExpenseStatus.PROCESSING,        action: 'PROCESSING',         performed_by: systemActorId },
    { from_status: ExpenseStatus.PROCESSING, to_status: ExpenseStatus.APPROVED,          action: 'AUTO_APPROVED',      performed_by: systemActorId },
    { from_status: ExpenseStatus.APPROVED,   to_status: ExpenseStatus.COMPLETED,         action: 'COMPLETED',          performed_by: systemActorId },
  ];
}

export function buildManualApprovalHistory(userId: number, systemActorId: number): HistoryEntry[] {
  return [
    { from_status: ExpenseStatus.DRAFT,      to_status: ExpenseStatus.SUBMITTED,         action: 'SUBMITTED',          performed_by: userId },
    { from_status: ExpenseStatus.SUBMITTED,  to_status: ExpenseStatus.PROCESSING,        action: 'PROCESSING',         performed_by: systemActorId },
    { from_status: ExpenseStatus.PROCESSING, to_status: ExpenseStatus.APPROVAL_REQUIRED, action: 'APPROVAL_REQUESTED', performed_by: systemActorId },
  ];
}

export function buildApproveHistory(adminId: number, systemActorId: number, comments?: string): HistoryEntry[] {
  return [
    { from_status: ExpenseStatus.APPROVAL_REQUIRED, to_status: ExpenseStatus.APPROVED,  action: 'APPROVED',  performed_by: adminId,       comments },
    { from_status: ExpenseStatus.APPROVED,          to_status: ExpenseStatus.COMPLETED, action: 'COMPLETED', performed_by: systemActorId },
  ];
}

export function buildRejectHistory(adminId: number, comments: string): HistoryEntry[] {
  return [
    { from_status: ExpenseStatus.APPROVAL_REQUIRED, to_status: ExpenseStatus.REJECTED, action: 'REJECTED', performed_by: adminId, comments },
  ];
}
