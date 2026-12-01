import { PrismaClient, ExpenseStatus, ExpensePriority, UserRole, UserStatus } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();
const SALT_ROUNDS = 10;

async function main(): Promise<void> {
  console.log('🌱 Seeding database...');

  // Pre-hash passwords so seed is idempotent and secure
  const userPasswordHash = await bcrypt.hash('password123', SALT_ROUNDS);
  const adminPasswordHash = await bcrypt.hash('admin123', SALT_ROUNDS);

  // ─── Users ────────────────────────────────────────────────────────────────
  const john = await prisma.user.upsert({
    where: { email: 'john@example.com' },
    update: { password_hash: userPasswordHash },
    create: {
      name: 'John Doe',
      email: 'john@example.com',
      password_hash: userPasswordHash,
      role: UserRole.USER,
      status: UserStatus.ACTIVE,
    },
  });

  const jane = await prisma.user.upsert({
    where: { email: 'jane@example.com' },
    update: { password_hash: userPasswordHash },
    create: {
      name: 'Jane Smith',
      email: 'jane@example.com',
      password_hash: userPasswordHash,
      role: UserRole.USER,
      status: UserStatus.ACTIVE,
    },
  });

  const admin = await prisma.user.upsert({
    where: { email: 'admin@example.com' },
    update: { password_hash: adminPasswordHash },
    create: {
      name: 'Admin User',
      email: 'admin@example.com',
      password_hash: adminPasswordHash,
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
    },
  });

  // Second admin — admins cannot approve their own expenses (APPR-3), so a
  // second approver is needed for any expense an admin submits for themselves.
  const financeAdmin = await prisma.user.upsert({
    where: { email: 'finance.admin@example.com' },
    update: { password_hash: adminPasswordHash },
    create: {
      name: 'Finance Admin',
      email: 'finance.admin@example.com',
      password_hash: adminPasswordHash,
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
    },
  });

  // Inactive user — required for AUTH-008 test scenario
  const inactive = await prisma.user.upsert({
    where: { email: 'inactive@example.com' },
    update: { password_hash: userPasswordHash },
    create: {
      name: 'Inactive User',
      email: 'inactive@example.com',
      password_hash: userPasswordHash,
      role: UserRole.USER,
      status: UserStatus.INACTIVE,
    },
  });

  console.log(
    `✅ Users ready: ${john.name}, ${jane.name}, ${admin.name}, ${financeAdmin.name}, ${inactive.name}`,
  );

  // Sample expenses are only inserted into an empty database, so the seed can
  // run on every container start without creating duplicates.
  if ((await prisma.expense.count()) > 0) {
    console.log('ℹ️  Expenses already present — skipping sample expenses');
    console.log('🎉 Seeding complete!');
    return;
  }

  // ─── Expenses ─────────────────────────────────────────────────────────────

  // 1. Office Supplies — John — Engineering — Supplies — DRAFT
  const expense1 = await prisma.expense.create({
    data: {
      title: 'Office Supplies',
      employee_id: john.id,
      department: 'Engineering',
      category: 'Supplies',
      amount: 2500,
      expense_date: new Date('2026-11-01'),
      description: 'Stationery and office supplies for the team',
      priority: ExpensePriority.LOW,
      status: ExpenseStatus.DRAFT,
      created_by: john.id,
    },
  });

  // 2. Client Meeting Travel — John — Engineering — Travel — DRAFT
  const expense2 = await prisma.expense.create({
    data: {
      title: 'Client Meeting Travel',
      employee_id: john.id,
      department: 'Engineering',
      category: 'Travel',
      amount: 12500,
      expense_date: new Date('2026-11-05'),
      description: 'Travel expenses for client meeting in Mumbai',
      priority: ExpensePriority.HIGH,
      status: ExpenseStatus.DRAFT,
      created_by: john.id,
    },
  });

  // 3. Software License — Jane — Sales — Software — COMPLETED (auto-approved, < ₹5,000)
  const expense3 = await prisma.expense.create({
    data: {
      title: 'Software License',
      employee_id: jane.id,
      department: 'Sales',
      category: 'Software',
      amount: 4999,
      expense_date: new Date('2026-11-10'),
      description: 'Annual CRM software license renewal',
      priority: ExpensePriority.MEDIUM,
      status: ExpenseStatus.COMPLETED,
      created_by: jane.id,
    },
  });

  // 4. Team Dinner — Jane — Sales — Food — APPROVAL_REQUIRED
  const expense4 = await prisma.expense.create({
    data: {
      title: 'Team Dinner',
      employee_id: jane.id,
      department: 'Sales',
      category: 'Food',
      amount: 8750,
      expense_date: new Date('2026-11-15'),
      description: 'Team dinner after quarterly review',
      priority: ExpensePriority.MEDIUM,
      status: ExpenseStatus.APPROVAL_REQUIRED,
      created_by: jane.id,
    },
  });

  // 5. Conference Registration — John — Engineering — Training — COMPLETED
  const expense5 = await prisma.expense.create({
    data: {
      title: 'Conference Registration',
      employee_id: john.id,
      department: 'Engineering',
      category: 'Training',
      amount: 15000,
      expense_date: new Date('2026-11-20'),
      description: 'NodeJS conference registration fee',
      priority: ExpensePriority.HIGH,
      status: ExpenseStatus.COMPLETED,
      created_by: john.id,
    },
  });

  console.log(`✅ Expenses created: ${expense1.title}, ${expense2.title}, ${expense3.title}, ${expense4.title}, ${expense5.title}`);

  // ─── Expense History ───────────────────────────────────────────────────────

  // Expense 1 (DRAFT): CREATED only
  await prisma.expenseHistory.create({
    data: {
      expense_id: expense1.id,
      from_status: null,
      to_status: ExpenseStatus.DRAFT,
      action: 'CREATED',
      comments: 'Expense created',
      performed_by: john.id,
    },
  });

  // Expense 2 (DRAFT): CREATED only
  await prisma.expenseHistory.create({
    data: {
      expense_id: expense2.id,
      from_status: null,
      to_status: ExpenseStatus.DRAFT,
      action: 'CREATED',
      comments: 'Expense created',
      performed_by: john.id,
    },
  });

  // Expense 3 (COMPLETED): auto-approval path — below the ₹5,000 threshold
  await prisma.expenseHistory.createMany({
    data: [
      {
        expense_id: expense3.id,
        from_status: null,
        to_status: ExpenseStatus.DRAFT,
        action: 'CREATED',
        comments: 'Expense created',
        performed_by: jane.id,
      },
      {
        expense_id: expense3.id,
        from_status: ExpenseStatus.DRAFT,
        to_status: ExpenseStatus.SUBMITTED,
        action: 'SUBMITTED',
        comments: 'Expense submitted for review',
        performed_by: jane.id,
      },
      {
        expense_id: expense3.id,
        from_status: ExpenseStatus.SUBMITTED,
        to_status: ExpenseStatus.PROCESSING,
        action: 'PROCESSING',
        performed_by: admin.id,
      },
      {
        expense_id: expense3.id,
        from_status: ExpenseStatus.PROCESSING,
        to_status: ExpenseStatus.APPROVED,
        action: 'AUTO_APPROVED',
        comments: 'Below approval threshold',
        performed_by: admin.id,
      },
      {
        expense_id: expense3.id,
        from_status: ExpenseStatus.APPROVED,
        to_status: ExpenseStatus.COMPLETED,
        action: 'COMPLETED',
        performed_by: admin.id,
      },
    ],
  });

  // Expense 4 (APPROVAL_REQUIRED): CREATED → SUBMITTED → PROCESSING → APPROVAL_REQUESTED
  await prisma.expenseHistory.createMany({
    data: [
      {
        expense_id: expense4.id,
        from_status: null,
        to_status: ExpenseStatus.DRAFT,
        action: 'CREATED',
        comments: 'Expense created',
        performed_by: jane.id,
      },
      {
        expense_id: expense4.id,
        from_status: ExpenseStatus.DRAFT,
        to_status: ExpenseStatus.SUBMITTED,
        action: 'SUBMITTED',
        comments: 'Expense submitted for review',
        performed_by: jane.id,
      },
      {
        expense_id: expense4.id,
        from_status: ExpenseStatus.SUBMITTED,
        to_status: ExpenseStatus.PROCESSING,
        action: 'PROCESSING',
        comments: 'System began processing the expense',
        performed_by: admin.id,
      },
      {
        expense_id: expense4.id,
        from_status: ExpenseStatus.PROCESSING,
        to_status: ExpenseStatus.APPROVAL_REQUIRED,
        action: 'APPROVAL_REQUESTED',
        comments: 'Approval required due to amount threshold',
        performed_by: admin.id,
      },
    ],
  });

  // Expense 5 (COMPLETED): full approval path
  await prisma.expenseHistory.createMany({
    data: [
      {
        expense_id: expense5.id,
        from_status: null,
        to_status: ExpenseStatus.DRAFT,
        action: 'CREATED',
        comments: 'Expense created',
        performed_by: john.id,
      },
      {
        expense_id: expense5.id,
        from_status: ExpenseStatus.DRAFT,
        to_status: ExpenseStatus.SUBMITTED,
        action: 'SUBMITTED',
        comments: 'Expense submitted for review',
        performed_by: john.id,
      },
      {
        expense_id: expense5.id,
        from_status: ExpenseStatus.SUBMITTED,
        to_status: ExpenseStatus.PROCESSING,
        action: 'PROCESSING',
        comments: 'System began processing the expense',
        performed_by: admin.id,
      },
      {
        expense_id: expense5.id,
        from_status: ExpenseStatus.PROCESSING,
        to_status: ExpenseStatus.APPROVAL_REQUIRED,
        action: 'APPROVAL_REQUESTED',
        comments: 'Approval required due to amount threshold',
        performed_by: admin.id,
      },
      {
        expense_id: expense5.id,
        from_status: ExpenseStatus.APPROVAL_REQUIRED,
        to_status: ExpenseStatus.APPROVED,
        action: 'APPROVED',
        comments: 'Approved by admin',
        performed_by: admin.id,
      },
      {
        expense_id: expense5.id,
        from_status: ExpenseStatus.APPROVED,
        to_status: ExpenseStatus.COMPLETED,
        action: 'COMPLETED',
        comments: 'Payment processed and expense completed',
        performed_by: admin.id,
      },
    ],
  });

  // Count history entries
  const historyCount = await prisma.expenseHistory.count();
  console.log(`✅ Expense history entries created: ${historyCount}`);
  console.log('🎉 Seeding complete!');
}

main()
  .catch((err: unknown) => {
    console.error('❌ Seed failed:', err);
    process.exit(1);
  })
  .finally(() => {
    void prisma.$disconnect();
  });
