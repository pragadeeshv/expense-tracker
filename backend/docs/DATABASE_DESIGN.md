# Backend Database Design Document

**Expense Management & Approval Platform — Database Schema**

Document purpose: Define the complete PostgreSQL database schema, constraints, relationships, indexes, seed data, migration strategy, and transaction requirements for the Expense Management & Approval Platform as described in the [Product Requirements Document](./PRD.md) and the [Technical Design Document](./TECHNICAL_DESIGN.md).

---

## Table of Contents

1. [Database Engine](#1-database-engine)
2. [Enum Definitions](#2-enum-definitions)
3. [Table Definitions](#3-table-definitions)
   - 3.1 [users](#31-users)
   - 3.2 [expenses](#32-expenses)
   - 3.3 [expense_history](#33-expense_history)
4. [Entity-Relationship Diagram](#4-entity-relationship-diagram)
5. [Relationships Summary](#5-relationships-summary)
6. [Indexes](#6-indexes)
7. [Prisma Schema](#7-prisma-schema)
8. [Migration Strategy](#8-migration-strategy)
9. [Seed Data](#9-seed-data)
10. [Transaction Requirements](#10-transaction-requirements)

---

## 1. Database Engine

| Property | Value |
|---|---|
| Engine | PostgreSQL 16 |
| Character set | UTF-8 |
| Timezone | UTC (all timestamps stored as `timestamptz`) |
| ORM | Prisma |
| Connection string | `DATABASE_URL` environment variable |

---

## 2. Enum Definitions

Prisma maps each enum to a PostgreSQL `CREATE TYPE ... AS ENUM (...)`.

### 2.1 UserRole

Controls access level and RBAC gate checks.

| Value | Description |
|---|---|
| `USER` | Standard employee — can create, view own, and submit expenses |
| `ADMIN` | Administrator — all USER capabilities plus approve/reject, view all, manage users |

### 2.2 UserStatus

Soft-enable/disable for user accounts without deleting data.

| Value | Description |
|---|---|
| `ACTIVE` | User can authenticate and use the system |
| `INACTIVE` | User is disabled; login attempts are rejected |

### 2.3 ExpenseStatus

Represents every state in the deterministic expense workflow.

| Value | Description |
|---|---|
| `DRAFT` | Initial state; expense created but not yet submitted |
| `SUBMITTED` | User has submitted the expense for processing |
| `PROCESSING` | System is evaluating the expense (auto-approval check happens here) |
| `APPROVAL_REQUIRED` | Expense amount ≥ ₹5,000; waiting for admin approval |
| `APPROVED` | Admin has approved the expense (or auto-approved below threshold) |
| `REJECTED` | Admin has rejected the expense (requires comment) |
| `COMPLETED` | Terminal success state; expense fully processed |
| `FAILED` | Terminal failure state; processing encountered an error |

**Workflow transitions:**

```
DRAFT → SUBMITTED → PROCESSING ─┬─→ APPROVAL_REQUIRED ─┬─→ APPROVED → COMPLETED
                                 │                       └─→ REJECTED → DRAFT
                                 ├─→ APPROVED → COMPLETED
                                 └─→ FAILED
```

### 2.4 ExpensePriority

User-assigned priority level for the expense request.

| Value | Description |
|---|---|
| `LOW` | Low urgency |
| `MEDIUM` | Normal urgency |
| `HIGH` | Urgent / time-sensitive |

### 2.5 Enum Summary Table

| Enum | Values |
|---|---|
| `UserRole` | `USER`, `ADMIN` |
| `UserStatus` | `ACTIVE`, `INACTIVE` |
| `ExpensePriority` | `LOW`, `MEDIUM`, `HIGH` |
| `ExpenseStatus` | `DRAFT`, `SUBMITTED`, `PROCESSING`, `APPROVAL_REQUIRED`, `APPROVED`, `COMPLETED`, `REJECTED`, `FAILED` |

---

## 3. Table Definitions

### 3.1 `users`

Stores all user accounts (both regular users and administrators).

| Column | Type | Nullable | Default | Constraints | Description |
|---|---|---|---|---|---|
| `id` | `SERIAL` (Int) | No | Auto-increment | **PK** | Unique user identifier |
| `name` | `VARCHAR(255)` | No | — | — | Full display name |
| `email` | `VARCHAR(255)` | No | — | **UNIQUE** | Login email address |
| `password_hash` | `VARCHAR(255)` | No | — | — | bcrypt hashed password |
| `role` | `UserRole` | No | `USER` | — | RBAC role |
| `status` | `UserStatus` | No | `ACTIVE` | — | Account status |
| `created_at` | `TIMESTAMPTZ` | No | `now()` | — | Record creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | No | `now()` | Auto-update on modify | Last modification timestamp |

**Constraints:**
- **Primary key:** `id`
- **Unique:** `email` — prevents duplicate accounts
- **Not null:** all columns

**Indexes:**
- `users_email_key` — UNIQUE index on `email` (created automatically by the unique constraint)

**Security note:** The `password_hash` column must **never** be included in any API response. Prisma queries must explicitly `select` or `omit` this field.

---

### 3.2 `expenses`

Stores all expense requests. Each expense belongs to one employee (the creator) and has exactly one current status.

| Column | Type | Nullable | Default | Constraints | Description |
|---|---|---|---|---|---|
| `id` | `SERIAL` (Int) | No | Auto-increment | **PK** | Unique expense identifier |
| `title` | `VARCHAR(255)` | No | — | — | Short descriptive title |
| `employee_id` | `INT` | No | — | **FK → users.id** | The user who owns/created this expense |
| `department` | `VARCHAR(100)` | No | — | — | Department name (e.g. Sales, Engineering) |
| `category` | `VARCHAR(100)` | No | — | — | Expense category (e.g. Travel, Software) |
| `amount` | `DECIMAL(12,2)` | No | — | `CHECK (amount > 0)` | Expense amount in ₹; must be positive |
| `expense_date` | `DATE` | No | — | — | Date the expense was incurred |
| `description` | `TEXT` | Yes | `''` | — | Detailed description of the expense |
| `priority` | `ExpensePriority` | No | `MEDIUM` | — | User-assigned priority level |
| `status` | `ExpenseStatus` | No | `DRAFT` | — | Current workflow status |
| `created_by` | `INT` | No | — | **FK → users.id** | User who created the record (same as employee_id on creation) |
| `created_at` | `TIMESTAMPTZ` | No | `now()` | — | Record creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | No | `now()` | Auto-update on modify | Last modification timestamp |

**Constraints:**
- **Primary key:** `id`
- **Foreign keys:**
  - `employee_id` → `users.id` (ON DELETE RESTRICT — cannot delete a user who owns expenses)
  - `created_by` → `users.id` (ON DELETE RESTRICT)
- **Check:** `amount > 0`
- **Not null:** all columns except `description`

**Indexes:**
- `expenses_employee_id_idx` — queries for "my expenses" (`WHERE employee_id = ?`)
- `expenses_status_idx` — status filters and admin approval queue (`WHERE status = 'APPROVAL_REQUIRED'`)
- `expenses_department_idx` — department filter (`WHERE department = ?`)
- `expenses_created_at_idx` — default sort order and date range filtering
- `expenses_created_by_idx` — lookup by creator

**Column rationale:**
- `employee_id` vs `created_by`: The PRD lists both. `employee_id` is the expense owner (the person the expense belongs to). `created_by` is the user who physically created the record. On initial creation they are identical, but the distinction allows an admin to create an expense on behalf of another user in future extensions.
- `amount` uses `DECIMAL(12,2)` for precise currency arithmetic — avoids floating-point rounding issues. Max value: 9,999,999,999.99.
- `description` is `TEXT` (nullable) because the PRD does not list it as required. An empty default avoids null checks in application code.

---

### 3.3 `expense_history`

Immutable audit log recording every workflow status transition. One row per transition.

| Column | Type | Nullable | Default | Constraints | Description |
|---|---|---|---|---|---|
| `id` | `SERIAL` (Int) | No | Auto-increment | **PK** | Unique history entry identifier |
| `expense_id` | `INT` | No | — | **FK → expenses.id** | The expense this transition belongs to |
| `from_status` | `ExpenseStatus` | Yes | `NULL` | — | Previous status (`NULL` for the initial creation entry) |
| `to_status` | `ExpenseStatus` | No | — | — | New status after the transition |
| `action` | `VARCHAR(50)` | No | — | — | Action name that triggered the transition (see below) |
| `comments` | `TEXT` | Yes | `NULL` | — | Optional comment (required on rejection) |
| `performed_by` | `INT` | No | — | **FK → users.id** | User who performed the action |
| `created_at` | `TIMESTAMPTZ` | No | `now()` | — | Timestamp of the transition |

**Constraints:**
- **Primary key:** `id`
- **Foreign keys:**
  - `expense_id` → `expenses.id` (ON DELETE CASCADE — if an expense is deleted, its history is removed)
  - `performed_by` → `users.id` (ON DELETE RESTRICT — cannot delete a user who has audit trail entries)
- **Not null:** all columns except `from_status` and `comments`

**Indexes:**
- `expense_history_expense_id_idx` — fetch full history for an expense (`WHERE expense_id = ?`)
- `expense_history_performed_by_idx` — audit queries by actor
- `expense_history_created_at_idx` — chronological ordering of history entries

**Immutability:** This table is **append-only**. Application code must never `UPDATE` or `DELETE` individual history rows. This guarantees a tamper-proof audit trail.

**Action values:**

| Action | Description | From → To |
|---|---|---|
| `CREATED` | Expense record created | `NULL` → `DRAFT` |
| `SUBMITTED` | User submitted the expense | `DRAFT` → `SUBMITTED` |
| `PROCESSING` | System moved to processing | `SUBMITTED` → `PROCESSING` |
| `AUTO_APPROVED` | Amount < ₹5,000; auto-approved | `PROCESSING` → `APPROVED` |
| `APPROVAL_REQUESTED` | Amount ≥ ₹5,000; requires admin | `PROCESSING` → `APPROVAL_REQUIRED` |
| `APPROVED` | Admin approved the expense | `APPROVAL_REQUIRED` → `APPROVED` |
| `REJECTED` | Admin rejected the expense | `APPROVAL_REQUIRED` → `REJECTED` |
| `COMPLETED` | Expense fully processed | `APPROVED` → `COMPLETED` |
| `FAILED` | Processing encountered an error | `PROCESSING` → `FAILED` |
| `RESUBMITTED` | Rejected expense returned to draft | `REJECTED` → `DRAFT` |

---

## 4. Entity-Relationship Diagram

```
┌──────────────────────────────────────────────────────┐
│                        users                         │
├──────────────────────────────────────────────────────┤
│ PK │ id           │ SERIAL        │ NOT NULL         │
│    │ name         │ VARCHAR(255)  │ NOT NULL         │
│ UQ │ email        │ VARCHAR(255)  │ NOT NULL, UNIQUE │
│    │ password_hash│ VARCHAR(255)  │ NOT NULL         │
│    │ role         │ UserRole      │ NOT NULL, DEF    │
│    │ status       │ UserStatus    │ NOT NULL, DEF    │
│    │ created_at   │ TIMESTAMPTZ   │ NOT NULL, DEF    │
│    │ updated_at   │ TIMESTAMPTZ   │ NOT NULL, DEF    │
└──────────┬───────────────────┬───────────────────────┘
           │                   │
           │ 1                 │ 1
           │                   │
           │ ╔═════════════════╧═══════════╗
           │ ║  employee_id    created_by   ║
           │ ╚═════════╤═══════════════════╤╝
           │           │ N                 │ N
           │           │                   │
┌──────────┴───────────┴───────────────────┴───────────┐
│                       expenses                        │
├──────────────────────────────────────────────────────┤
│ PK │ id           │ SERIAL        │ NOT NULL         │
│    │ title        │ VARCHAR(255)  │ NOT NULL         │
│ FK │ employee_id  │ INT           │ NOT NULL → users │
│    │ department   │ VARCHAR(100)  │ NOT NULL         │
│    │ category     │ VARCHAR(100)  │ NOT NULL         │
│    │ amount       │ DECIMAL(12,2) │ NOT NULL, CHK>0  │
│    │ expense_date │ DATE          │ NOT NULL         │
│    │ description  │ TEXT          │ NULLABLE         │
│    │ priority     │ ExpensePriority│ NOT NULL, DEF   │
│    │ status       │ ExpenseStatus │ NOT NULL, DEF    │
│ FK │ created_by   │ INT           │ NOT NULL → users │
│    │ created_at   │ TIMESTAMPTZ   │ NOT NULL, DEF    │
│    │ updated_at   │ TIMESTAMPTZ   │ NOT NULL, DEF    │
└──────────┬───────────────────────────────────────────┘
           │
           │ 1
           │
           │ N
┌──────────┴───────────────────────────────────────────┐
│                   expense_history                     │
├──────────────────────────────────────────────────────┤
│ PK │ id           │ SERIAL        │ NOT NULL         │
│ FK │ expense_id   │ INT           │ NOT NULL → exp.  │
│    │ from_status  │ ExpenseStatus │ NULLABLE         │
│    │ to_status    │ ExpenseStatus │ NOT NULL         │
│    │ action       │ VARCHAR(50)   │ NOT NULL         │
│    │ comments     │ TEXT          │ NULLABLE         │
│ FK │ performed_by │ INT           │ NOT NULL → users │
│    │ created_at   │ TIMESTAMPTZ   │ NOT NULL, DEF    │
└──────────────────────────────────────────────────────┘
```

**Relationship notation:**

```
users  1 ──── N  expenses        (via employee_id)
users  1 ──── N  expenses        (via created_by)
users  1 ──── N  expense_history (via performed_by)
expenses 1 ──── N  expense_history (via expense_id)
```

---

## 5. Relationships Summary

| Parent Table | Child Table | FK Column | Cardinality | ON DELETE |
|---|---|---|---|---|
| `users` | `expenses` | `employee_id` | One-to-Many | RESTRICT |
| `users` | `expenses` | `created_by` | One-to-Many | RESTRICT |
| `users` | `expense_history` | `performed_by` | One-to-Many | RESTRICT |
| `expenses` | `expense_history` | `expense_id` | One-to-Many | CASCADE |

**ON DELETE rationale:**

- **RESTRICT on `users`:** A user who owns expenses or has performed workflow actions must not be deleted — this would corrupt referential integrity and break audit trails. Use `UserStatus.INACTIVE` to disable accounts instead.
- **CASCADE on `expenses` → `expense_history`:** If an expense is deleted (only allowed in `DRAFT` status per business rules), its history entries are removed since they are meaningless without the parent.

---

## 6. Indexes

### 6.1 Complete Index Listing

| Table | Index Name | Column(s) | Type | Purpose |
|---|---|---|---|---|
| `users` | `users_pkey` | `id` | PK (unique, B-tree) | Primary key lookup |
| `users` | `users_email_key` | `email` | UNIQUE (B-tree) | Login lookup, duplicate prevention |
| `expenses` | `expenses_pkey` | `id` | PK (unique, B-tree) | Primary key lookup |
| `expenses` | `expenses_employee_id_idx` | `employee_id` | B-tree | "My expenses" query |
| `expenses` | `expenses_status_idx` | `status` | B-tree | Status filter, approval queue |
| `expenses` | `expenses_department_idx` | `department` | B-tree | Department filter |
| `expenses` | `expenses_created_at_idx` | `created_at` | B-tree | Default sort, date range filter |
| `expenses` | `expenses_created_by_idx` | `created_by` | B-tree | Creator lookup |
| `expense_history` | `expense_history_pkey` | `id` | PK (unique, B-tree) | Primary key lookup |
| `expense_history` | `expense_history_expense_id_idx` | `expense_id` | B-tree | Fetch history for an expense |
| `expense_history` | `expense_history_performed_by_idx` | `performed_by` | B-tree | Audit by actor |
| `expense_history` | `expense_history_created_at_idx` | `created_at` | B-tree | Chronological ordering |

### 6.2 Index Design Rationale

Indexes are chosen based on the query patterns required by the PRD:

| Query Pattern | Endpoint | Index Used |
|---|---|---|
| List user's own expenses | `GET /api/expenses` (as USER) | `expenses_employee_id_idx` |
| Filter by status | `GET /api/expenses?status=...` | `expenses_status_idx` |
| Admin approval queue | `GET /api/expenses?status=APPROVAL_REQUIRED` | `expenses_status_idx` |
| Filter by department | `GET /api/expenses?department=...` | `expenses_department_idx` |
| Sort by date (default) | `GET /api/expenses?sortBy=created_at` | `expenses_created_at_idx` |
| Fetch expense history | `GET /api/expenses/:id/history` | `expense_history_expense_id_idx` |
| Login by email | `POST /api/auth/login` | `users_email_key` |

**Composite indexes** are not defined initially. If query analysis reveals common multi-column filter patterns (e.g. `employee_id + status`), composite indexes can be added in a later migration without schema changes.

---

## 7. Prisma Schema

The complete `prisma/schema.prisma` file:

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ─── Enums ──────────────────────────────────────────

enum UserRole {
  USER
  ADMIN
}

enum UserStatus {
  ACTIVE
  INACTIVE
}

enum ExpenseStatus {
  DRAFT
  SUBMITTED
  PROCESSING
  APPROVAL_REQUIRED
  APPROVED
  REJECTED
  COMPLETED
  FAILED
}

enum ExpensePriority {
  LOW
  MEDIUM
  HIGH
}

// ─── Models ─────────────────────────────────────────

model User {
  id            Int        @id @default(autoincrement())
  name          String     @db.VarChar(255)
  email         String     @unique @db.VarChar(255)
  password_hash String     @db.VarChar(255)
  role          UserRole   @default(USER)
  status        UserStatus @default(ACTIVE)
  created_at    DateTime   @default(now()) @db.Timestamptz()
  updated_at    DateTime   @updatedAt @db.Timestamptz()

  // Relations
  owned_expenses   Expense[]        @relation("EmployeeExpenses")
  created_expenses Expense[]        @relation("CreatorExpenses")
  history_actions  ExpenseHistory[] @relation("PerformedByUser")

  @@map("users")
}

model Expense {
  id           Int             @id @default(autoincrement())
  title        String          @db.VarChar(255)
  employee_id  Int
  department   String          @db.VarChar(100)
  category     String          @db.VarChar(100)
  amount       Decimal         @db.Decimal(12, 2)
  expense_date DateTime        @db.Date
  description  String?         @default("") @db.Text
  priority     ExpensePriority @default(MEDIUM)
  status       ExpenseStatus   @default(DRAFT)
  created_by   Int
  created_at   DateTime        @default(now()) @db.Timestamptz()
  updated_at   DateTime        @updatedAt @db.Timestamptz()

  // Relations
  employee User             @relation("EmployeeExpenses", fields: [employee_id], references: [id], onDelete: Restrict)
  creator  User             @relation("CreatorExpenses", fields: [created_by], references: [id], onDelete: Restrict)
  history  ExpenseHistory[]

  // Indexes
  @@index([employee_id], map: "expenses_employee_id_idx")
  @@index([status], map: "expenses_status_idx")
  @@index([department], map: "expenses_department_idx")
  @@index([created_at], map: "expenses_created_at_idx")
  @@index([created_by], map: "expenses_created_by_idx")

  @@map("expenses")
}

model ExpenseHistory {
  id           Int           @id @default(autoincrement())
  expense_id   Int
  from_status  ExpenseStatus?
  to_status    ExpenseStatus
  action       String        @db.VarChar(50)
  comments     String?       @db.Text
  performed_by Int
  created_at   DateTime      @default(now()) @db.Timestamptz()

  // Relations
  expense   Expense @relation(fields: [expense_id], references: [id], onDelete: Cascade)
  performer User    @relation("PerformedByUser", fields: [performed_by], references: [id], onDelete: Restrict)

  // Indexes
  @@index([expense_id], map: "expense_history_expense_id_idx")
  @@index([performed_by], map: "expense_history_performed_by_idx")
  @@index([created_at], map: "expense_history_created_at_idx")

  @@map("expense_history")
}
```

---

## 8. Migration Strategy

### 8.1 Tools

| Command | Purpose | Environment |
|---|---|---|
| `npx prisma migrate dev --name <name>` | Create a new migration and apply it | Development |
| `npx prisma migrate deploy` | Apply pending migrations | Production / CI |
| `npx prisma migrate reset` | Drop DB, re-apply all migrations, run seed | Development |
| `npx prisma db push` | Push schema changes without creating migration files | Prototyping only |
| `npx prisma generate` | Regenerate the Prisma Client after schema changes | All |

### 8.2 Migration Naming Convention

Migrations follow the pattern: `YYYYMMDDHHMMSS_<descriptive_name>`

Prisma auto-generates the timestamp prefix. The descriptive name should be lowercase snake_case.

**Initial migration sequence:**

| Order | Migration Name | Description |
|---|---|---|
| 1 | `init` | Create enums, all three tables, constraints, and indexes |

**Future migration examples:**

| Migration Name | Description |
|---|---|
| `add_departments_table` | Normalize departments into a lookup table |
| `add_expense_attachments` | Add attachments table for file uploads |
| `add_composite_index_employee_status` | Performance optimization |

### 8.3 Migration Rules

1. **Never** edit an existing migration file that has been applied to any shared environment.
2. **Never** use `prisma db push` in production — always use versioned migrations.
3. **Always** review generated SQL before applying in production (`prisma migrate diff`).
4. **Always** test migrations against a copy of production data before deploying.
5. Migrations are applied automatically on Docker container startup via `npx prisma migrate deploy` in the Dockerfile CMD.

### 8.4 Initial Migration SQL

The first migration (`prisma migrate dev --name init`) generates SQL equivalent to:

```sql
-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('USER', 'ADMIN');
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'INACTIVE');
CREATE TYPE "ExpenseStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'PROCESSING', 'APPROVAL_REQUIRED', 'APPROVED', 'REJECTED', 'COMPLETED', 'FAILED');
CREATE TYPE "ExpensePriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateTable: users
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'USER',
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable: expenses
CREATE TABLE "expenses" (
    "id" SERIAL NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "employee_id" INTEGER NOT NULL,
    "department" VARCHAR(100) NOT NULL,
    "category" VARCHAR(100) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "expense_date" DATE NOT NULL,
    "description" TEXT DEFAULT '',
    "priority" "ExpensePriority" NOT NULL DEFAULT 'MEDIUM',
    "status" "ExpenseStatus" NOT NULL DEFAULT 'DRAFT',
    "created_by" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "expenses_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "expenses_amount_check" CHECK ("amount" > 0)
);

-- CreateTable: expense_history
CREATE TABLE "expense_history" (
    "id" SERIAL NOT NULL,
    "expense_id" INTEGER NOT NULL,
    "from_status" "ExpenseStatus",
    "to_status" "ExpenseStatus" NOT NULL,
    "action" VARCHAR(50) NOT NULL,
    "comments" TEXT,
    "performed_by" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "expense_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

CREATE INDEX "expenses_employee_id_idx" ON "expenses"("employee_id");
CREATE INDEX "expenses_status_idx" ON "expenses"("status");
CREATE INDEX "expenses_department_idx" ON "expenses"("department");
CREATE INDEX "expenses_created_at_idx" ON "expenses"("created_at");
CREATE INDEX "expenses_created_by_idx" ON "expenses"("created_by");

CREATE INDEX "expense_history_expense_id_idx" ON "expense_history"("expense_id");
CREATE INDEX "expense_history_performed_by_idx" ON "expense_history"("performed_by");
CREATE INDEX "expense_history_created_at_idx" ON "expense_history"("created_at");

-- AddForeignKey
ALTER TABLE "expenses"
    ADD CONSTRAINT "expenses_employee_id_fkey"
    FOREIGN KEY ("employee_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "expenses"
    ADD CONSTRAINT "expenses_created_by_fkey"
    FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "expense_history"
    ADD CONSTRAINT "expense_history_expense_id_fkey"
    FOREIGN KEY ("expense_id") REFERENCES "expenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "expense_history"
    ADD CONSTRAINT "expense_history_performed_by_fkey"
    FOREIGN KEY ("performed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
```

---

## 9. Seed Data

Seed data is defined in `prisma/seed.ts` and executed via `npx prisma db seed`.

### 9.1 Seed Users

| name | email | password (plain) | password_hash | role | status |
|---|---|---|---|---|---|
| John Doe | `john@example.com` | `password123` | *(bcrypt hash)* | `USER` | `ACTIVE` |
| Jane Smith | `jane@example.com` | `password123` | *(bcrypt hash)* | `USER` | `ACTIVE` |
| Admin User | `admin@example.com` | `admin123` | *(bcrypt hash)* | `ADMIN` | `ACTIVE` |

### 9.2 Seed Expenses

| title | employee | department | category | amount (₹) | priority | status | description |
|---|---|---|---|---|---|---|---|
| Office Supplies | John Doe | Engineering | Supplies | 2,500.00 | LOW | DRAFT | Pens, notebooks, and printer cartridges |
| Client Meeting Travel | John Doe | Engineering | Travel | 12,500.00 | HIGH | DRAFT | Travel expenses for client meeting in Mumbai |
| Software License | Jane Smith | Sales | Software | 4,999.00 | MEDIUM | SUBMITTED | Annual IDE license renewal |
| Team Dinner | Jane Smith | Sales | Food | 8,750.00 | MEDIUM | APPROVAL_REQUIRED | Quarterly team dinner |
| Conference Registration | John Doe | Engineering | Training | 15,000.00 | HIGH | COMPLETED | Annual tech conference registration fee |

### 9.3 Seed Expense History

For each seeded expense, the corresponding history entries are inserted to reflect its current status. For example, the "Conference Registration" expense (status: `COMPLETED`) would have:

| expense | from_status | to_status | action | performed_by | comments |
|---|---|---|---|---|---|
| Conference Registration | `NULL` | `DRAFT` | `CREATED` | John Doe | — |
| Conference Registration | `DRAFT` | `SUBMITTED` | `SUBMITTED` | John Doe | — |
| Conference Registration | `SUBMITTED` | `PROCESSING` | `PROCESSING` | System (Admin) | — |
| Conference Registration | `PROCESSING` | `APPROVAL_REQUIRED` | `APPROVAL_REQUESTED` | System (Admin) | Amount ≥ ₹5,000 |
| Conference Registration | `APPROVAL_REQUIRED` | `APPROVED` | `APPROVED` | Admin User | Approved for annual conference |
| Conference Registration | `APPROVED` | `COMPLETED` | `COMPLETED` | System (Admin) | — |

### 9.4 Seed Script Structure (`prisma/seed.ts`)

```typescript
import { PrismaClient, UserRole, UserStatus, ExpenseStatus, ExpensePriority } from "@prisma/client";
import bcrypt from "bcrypt";

const prisma = new PrismaClient();

async function main() {
  // 1. Clear existing data (in reverse FK order)
  await prisma.expenseHistory.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.user.deleteMany();

  // 2. Hash passwords
  const saltRounds = 10;
  const userPasswordHash = await bcrypt.hash("password123", saltRounds);
  const adminPasswordHash = await bcrypt.hash("admin123", saltRounds);

  // 3. Create users
  const john = await prisma.user.create({
    data: {
      name: "John Doe",
      email: "john@example.com",
      password_hash: userPasswordHash,
      role: UserRole.USER,
      status: UserStatus.ACTIVE,
    },
  });

  const jane = await prisma.user.create({
    data: {
      name: "Jane Smith",
      email: "jane@example.com",
      password_hash: userPasswordHash,
      role: UserRole.USER,
      status: UserStatus.ACTIVE,
    },
  });

  const admin = await prisma.user.create({
    data: {
      name: "Admin User",
      email: "admin@example.com",
      password_hash: adminPasswordHash,
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
    },
  });

  // 4. Create expenses with history
  // ... (expenses and corresponding history entries)

  console.log("Seed data created successfully");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
```

### 9.5 Package.json Seed Configuration

```json
{
  "prisma": {
    "seed": "ts-node --compiler-options {\"module\":\"commonjs\"} prisma/seed.ts"
  }
}
```

### 9.6 Test Credentials

| Role | Email | Password |
|---|---|---|
| User | `john@example.com` | `password123` |
| User | `jane@example.com` | `password123` |
| Admin | `admin@example.com` | `admin123` |

---

## 10. Transaction Requirements

Certain operations must be atomic — either all database writes succeed, or none are applied. Prisma's `$transaction()` API is used for this.

### 10.1 Operations Requiring Transactions

| Operation | Tables Modified | Why Atomic |
|---|---|---|
| **Submit expense** | `expenses` (status update) + `expense_history` (insert) | Status and history must be consistent; a history entry without a status change (or vice versa) would corrupt the audit trail |
| **Auto-approve workflow** | `expenses` (multiple status updates) + `expense_history` (multiple inserts) | The chain SUBMITTED → PROCESSING → APPROVED → COMPLETED involves multiple writes that must all succeed |
| **Admin approve** | `expenses` (status update) + `expense_history` (insert) | Same consistency requirement as submit |
| **Admin reject** | `expenses` (status update) + `expense_history` (insert) | Same consistency requirement; rejection comment must be persisted alongside the transition |
| **Create expense** | `expenses` (insert) + `expense_history` (insert CREATED entry) | The initial history entry must exist from the moment the expense is created |

### 10.2 Transaction Pattern

```typescript
// Example: Submitting an expense (amount < ₹5,000 triggers auto-approval chain)
async function submitExpense(expenseId: number, userId: number): Promise<Expense> {
  return prisma.$transaction(async (tx) => {
    // 1. Fetch and lock the expense
    const expense = await tx.expense.findUniqueOrThrow({ where: { id: expenseId } });

    // 2. Validate transition
    assertTransition(expense.status, ExpenseStatus.SUBMITTED);

    // 3. Determine target status chain based on amount
    const isAutoApprove = expense.amount.lessThan(AUTO_APPROVE_THRESHOLD);

    // 4. Update expense status
    const finalStatus = isAutoApprove ? ExpenseStatus.COMPLETED : ExpenseStatus.APPROVAL_REQUIRED;
    const updated = await tx.expense.update({
      where: { id: expenseId },
      data: { status: finalStatus },
    });

    // 5. Insert history entries for each intermediate transition
    const historyEntries = buildTransitionHistory(expense.status, finalStatus, userId);
    await tx.expenseHistory.createMany({ data: historyEntries });

    return updated;
  });
}
```

### 10.3 Transaction Isolation

Prisma uses PostgreSQL's default isolation level (`READ COMMITTED`). This is sufficient for this application because:

- Workflow transitions are protected by the state-machine validation (`assertTransition`) — concurrent requests attempting the same transition will fail at the application level.
- The `$transaction` block ensures read-then-write operations on a single expense are atomic within one connection.

If race conditions are observed under high concurrency (unlikely for this assessment), the isolation level can be escalated to `SERIALIZABLE` per-transaction:

```typescript
prisma.$transaction(async (tx) => { ... }, {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
});
```

### 10.4 Operations NOT Requiring Transactions

| Operation | Reason |
|---|---|
| List expenses | Read-only query |
| Get expense by ID | Read-only query |
| Get expense history | Read-only query |
| Update expense (Draft) | Single table write (no history entry for field edits in Draft) |
| Delete expense (Draft) | CASCADE handles history cleanup automatically |
| Login | Single read + no writes |
| Get current user | Single read |
| List users | Read-only query |

---

## Appendix: Column Quick Reference

### A.1 All Columns by Table

**`users` (8 columns)**

| # | Column | Type | PK | FK | UQ | NN | Default |
|---|---|---|---|---|---|---|---|
| 1 | `id` | `SERIAL` | ✅ | | | ✅ | auto |
| 2 | `name` | `VARCHAR(255)` | | | | ✅ | |
| 3 | `email` | `VARCHAR(255)` | | | ✅ | ✅ | |
| 4 | `password_hash` | `VARCHAR(255)` | | | | ✅ | |
| 5 | `role` | `UserRole` | | | | ✅ | `USER` |
| 6 | `status` | `UserStatus` | | | | ✅ | `ACTIVE` |
| 7 | `created_at` | `TIMESTAMPTZ` | | | | ✅ | `now()` |
| 8 | `updated_at` | `TIMESTAMPTZ` | | | | ✅ | `now()` |

**`expenses` (14 columns)**

| # | Column | Type | PK | FK | UQ | NN | Default |
|---|---|---|---|---|---|---|---|
| 1 | `id` | `SERIAL` | ✅ | | | ✅ | auto |
| 2 | `title` | `VARCHAR(255)` | | | | ✅ | |
| 3 | `employee_id` | `INT` | | ✅ | | ✅ | |
| 4 | `department` | `VARCHAR(100)` | | | | ✅ | |
| 5 | `category` | `VARCHAR(100)` | | | | ✅ | |
| 6 | `amount` | `DECIMAL(12,2)` | | | | ✅ | |
| 7 | `expense_date` | `DATE` | | | | ✅ | |
| 8 | `description` | `TEXT` | | | | | `''` |
| 9 | `priority` | `ExpensePriority` | | | | ✅ | `MEDIUM` |
| 10 | `status` | `ExpenseStatus` | | | | ✅ | `DRAFT` |
| 11 | `created_by` | `INT` | | ✅ | | ✅ | |
| 12 | `created_at` | `TIMESTAMPTZ` | | | | ✅ | `now()` |
| 13 | `updated_at` | `TIMESTAMPTZ` | | | | ✅ | `now()` |

**`expense_history` (8 columns)**

| # | Column | Type | PK | FK | UQ | NN | Default |
|---|---|---|---|---|---|---|---|
| 1 | `id` | `SERIAL` | ✅ | | | ✅ | auto |
| 2 | `expense_id` | `INT` | | ✅ | | ✅ | |
| 3 | `from_status` | `ExpenseStatus` | | | | | `NULL` |
| 4 | `to_status` | `ExpenseStatus` | | | | ✅ | |
| 5 | `action` | `VARCHAR(50)` | | | | ✅ | |
| 6 | `comments` | `TEXT` | | | | | `NULL` |
| 7 | `performed_by` | `INT` | | ✅ | | ✅ | |
| 8 | `created_at` | `TIMESTAMPTZ` | | | | ✅ | `now()` |

**Legend:** PK = Primary Key, FK = Foreign Key, UQ = Unique, NN = Not Null
