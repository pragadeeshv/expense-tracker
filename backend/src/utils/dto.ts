/**
 * DTO mappers — convert Prisma snake_case records to camelCase API responses.
 * This is the single place where the internal data model is translated to the
 * public API contract defined in API_SPECIFICATION.md.
 */

import type { ExpensePriority, ExpenseStatus, UserRole, UserStatus } from '@prisma/client';

// ─── User DTO ─────────────────────────────────────────────────────────────────

export interface UserDTO {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
}

export function toUserDTO(user: {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  created_at: Date;
  updated_at: Date;
}): UserDTO {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    createdAt: user.created_at.toISOString(),
    updatedAt: user.updated_at.toISOString(),
  };
}

// ─── Expense DTO ──────────────────────────────────────────────────────────────

export interface ExpenseDTO {
  id: number;
  title: string;
  employeeId: number;
  department: string;
  category: string;
  amount: number;
  expenseDate: string;
  description: string | null;
  priority: ExpensePriority;
  status: ExpenseStatus;
  createdBy: number;
  createdAt: string;
  updatedAt: string;
  employee: {
    id: number;
    name: string;
    email: string;
  };
}

export function toExpenseDTO(expense: {
  id: number;
  title: string;
  employee_id: number;
  department: string;
  category: string;
  amount: number;
  expense_date: Date;
  description: string | null;
  priority: ExpensePriority;
  status: ExpenseStatus;
  created_by: number;
  created_at: Date;
  updated_at: Date;
  employee: { id: number; name: string; email: string };
}): ExpenseDTO {
  return {
    id: expense.id,
    title: expense.title,
    employeeId: expense.employee_id,
    department: expense.department,
    category: expense.category,
    amount: expense.amount,
    expenseDate: expense.expense_date.toISOString().split('T')[0],
    description: expense.description,
    priority: expense.priority,
    status: expense.status,
    createdBy: expense.created_by,
    createdAt: expense.created_at.toISOString(),
    updatedAt: expense.updated_at.toISOString(),
    employee: expense.employee,
  };
}

// ─── History DTO ──────────────────────────────────────────────────────────────

export interface HistoryEntryDTO {
  id: number;
  expenseId: number;
  fromStatus: ExpenseStatus | null;
  toStatus: ExpenseStatus;
  action: string;
  comments: string | null;
  performedBy: number;
  createdAt: string;
  performer: {
    id: number;
    name: string;
    email: string;
    role: UserRole;
  };
}

export function toHistoryEntryDTO(entry: {
  id: number;
  expense_id: number;
  from_status: ExpenseStatus | null;
  to_status: ExpenseStatus;
  action: string;
  comments: string | null;
  performed_by: number;
  created_at: Date;
  performer: { id: number; name: string; email: string; role: UserRole };
}): HistoryEntryDTO {
  return {
    id: entry.id,
    expenseId: entry.expense_id,
    fromStatus: entry.from_status,
    toStatus: entry.to_status,
    action: entry.action,
    comments: entry.comments,
    performedBy: entry.performed_by,
    createdAt: entry.created_at.toISOString(),
    performer: entry.performer,
  };
}
