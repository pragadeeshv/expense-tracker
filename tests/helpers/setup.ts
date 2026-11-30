/**
 * DB lifecycle helpers for integration tests.
 *
 * Usage in test files:
 *   import { truncateTables, disconnectPrisma } from '../helpers/setup';
 *
 *   beforeEach(async () => { await truncateTables(); });
 *   afterAll(async () => { await disconnectPrisma(); });
 */
import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();

/**
 * Truncate test-generated data (expenses + history) while preserving seed users.
 * Call in beforeEach so each test starts with a clean slate.
 */
export async function truncateTables(): Promise<void> {
  // Order matters — history references expenses
  await prisma.expenseHistory.deleteMany({});
  await prisma.expense.deleteMany({});
}

/**
 * Disconnect Prisma client. Call in afterAll.
 */
export async function disconnectPrisma(): Promise<void> {
  await prisma.$disconnect();
}
