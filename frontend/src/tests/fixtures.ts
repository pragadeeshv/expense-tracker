import type { ExpenseDTO } from '../types/expense.types';
import type { HistoryEntryDTO } from '../types/history.types';
import type { UserDTO } from '../types/user.types';
import type { DashboardStats } from '../types/dashboard.types';
import type { PaginationMeta } from '../types/api.types';

export const employee: UserDTO = {
  id: 1,
  name: 'John Doe',
  email: 'john@example.com',
  role: 'USER',
  status: 'ACTIVE',
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
};

export const admin: UserDTO = {
  ...employee,
  id: 3,
  name: 'Admin User',
  email: 'admin@example.com',
  role: 'ADMIN',
};

export function makeExpense(overrides: Partial<ExpenseDTO> = {}): ExpenseDTO {
  return {
    id: 101,
    title: 'Client Meeting Travel',
    employeeId: employee.id,
    department: 'Sales',
    category: 'Travel',
    amount: 12500,
    expenseDate: '2026-11-10',
    description: 'Travel for client meeting',
    priority: 'HIGH',
    status: 'DRAFT',
    createdBy: employee.id,
    createdAt: '2026-11-10T09:00:00.000Z',
    updatedAt: '2026-11-10T09:00:00.000Z',
    employee: { id: employee.id, name: employee.name, email: employee.email },
    ...overrides,
  };
}

export function makeHistory(overrides: Partial<HistoryEntryDTO> = {}): HistoryEntryDTO {
  return {
    id: 1,
    expenseId: 101,
    fromStatus: null,
    toStatus: 'DRAFT',
    action: 'CREATED',
    comments: null,
    performedBy: employee.id,
    createdAt: '2026-11-10T09:00:00.000Z',
    performer: { id: employee.id, name: employee.name, email: employee.email, role: 'USER' },
    ...overrides,
  };
}

export function makeMeta(overrides: Partial<PaginationMeta> = {}): PaginationMeta {
  return { page: 1, pageSize: 10, totalCount: 1, totalPages: 1, ...overrides };
}

export const dashboardStats: DashboardStats = {
  totalExpenses: 7,
  totalAmount: 45250,
  byStatus: {
    DRAFT: 2,
    SUBMITTED: 0,
    PROCESSING: 0,
    APPROVAL_REQUIRED: 1,
    APPROVED: 0,
    REJECTED: 1,
    COMPLETED: 3,
    FAILED: 0,
  },
  byDepartment: { Sales: 4, Engineering: 3 },
  pendingApprovals: 1,
  recentActivity: [
    { id: 101, title: 'Client Meeting Travel', amount: 12500, status: 'APPROVAL_REQUIRED', updated_at: '2026-11-10T09:00:00.000Z' },
  ],
};

/** Shape of a successful axios response wrapping the API envelope. */
export const ok = <T>(data: T) => ({ data: { success: true as const, data } });

export const okPage = <T>(data: T[], meta: PaginationMeta = makeMeta({ totalCount: data.length })) => ({
  data: { success: true as const, data, meta },
});

/** Shape of an axios error carrying the API's JSON error body. */
export function apiError(status: number, message: string, code = 'ERROR') {
  return Object.assign(new Error(message), {
    isAxiosError: true,
    response: { status, data: { success: false, error: { code, message } } },
  });
}
