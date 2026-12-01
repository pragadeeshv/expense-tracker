export type ExpenseStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'PROCESSING'
  | 'APPROVAL_REQUIRED'
  | 'APPROVED'
  | 'REJECTED'
  | 'COMPLETED'
  | 'FAILED';

export type ExpensePriority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface ExpenseEmployee {
  id: number;
  name: string;
  email: string;
}

export interface ExpenseDTO {
  id: number;
  title: string;
  employeeId: number;
  department: string;
  category: string;
  amount: number;
  expenseDate: string; // "YYYY-MM-DD"
  description: string | null;
  priority: ExpensePriority;
  status: ExpenseStatus;
  createdBy: number;
  createdAt: string;
  updatedAt: string;
  employee: ExpenseEmployee;
}

export interface CreateExpensePayload {
  title: string;
  department: string;
  category: string;
  amount: number;
  expenseDate: string;
  description?: string;
  priority: ExpensePriority;
}

export type UpdateExpensePayload = Partial<CreateExpensePayload>;

export interface ExpenseListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: ExpenseStatus;
  department?: string;
  category?: string;
  priority?: ExpensePriority;
  sortBy?: 'id' | 'created_at' | 'expense_date' | 'amount' | 'title' | 'status';
  sortOrder?: 'asc' | 'desc';
  startDate?: string;
  endDate?: string;
}
