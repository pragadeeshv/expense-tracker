import { ExpenseStatus, UserRole } from '@prisma/client';
import { prisma } from '../utils/prisma';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface RecentActivityItem {
  id: number;
  title: string;
  amount: number;
  status: ExpenseStatus;
  updated_at: Date;
}

export interface DashboardStats {
  totalExpenses: number;
  totalAmount: number;
  byStatus: Record<string, number>;
  byDepartment: Record<string, number>;
  pendingApprovals: number;
  recentActivity: RecentActivityItem[];
}

// ─── Service ─────────────────────────────────────────────────────────────────

export async function getDashboardStats(userId: number, role: UserRole): Promise<DashboardStats> {
  // Build the where clause: ADMIN sees all, USER sees only their own
  const whereClause = role === UserRole.ADMIN ? {} : { employee_id: userId };

  const [
    totalExpenses,
    aggregateResult,
    statusGroups,
    departmentGroups,
    pendingApprovals,
    recentActivity,
  ] = await Promise.all([
    // Total count
    prisma.expense.count({ where: whereClause }),

    // Sum of amounts
    prisma.expense.aggregate({
      where: whereClause,
      _sum: { amount: true },
    }),

    // Count per status
    prisma.expense.groupBy({
      by: ['status'],
      where: whereClause,
      _count: { id: true },
    }),

    // Count per department
    prisma.expense.groupBy({
      by: ['department'],
      where: whereClause,
      _count: { id: true },
    }),

    // Pending approvals
    prisma.expense.count({
      where: { ...whereClause, status: ExpenseStatus.APPROVAL_REQUIRED },
    }),

    // Last 5 expenses ordered by updated_at DESC
    prisma.expense.findMany({
      where: whereClause,
      orderBy: { updated_at: 'desc' },
      take: 5,
      select: {
        id: true,
        title: true,
        amount: true,
        status: true,
        updated_at: true,
      },
    }),
  ]);

  // Build byStatus map
  const byStatus: Record<string, number> = {};
  for (const group of statusGroups) {
    byStatus[group.status] = group._count.id;
  }

  // Build byDepartment map
  const byDepartment: Record<string, number> = {};
  for (const group of departmentGroups) {
    byDepartment[group.department] = group._count.id;
  }

  // Convert Decimal amounts in recentActivity
  const recentActivityMapped: RecentActivityItem[] = recentActivity.map((item) => ({
    id: item.id,
    title: item.title,
    amount: item.amount.toNumber(),
    status: item.status,
    updated_at: item.updated_at,
  }));

  return {
    totalExpenses,
    totalAmount: aggregateResult._sum.amount?.toNumber() ?? 0,
    byStatus,
    byDepartment,
    pendingApprovals,
    recentActivity: recentActivityMapped,
  };
}
