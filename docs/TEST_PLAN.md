# Backend Test Plan

**Expense Management & Approval Platform — Test Scenarios & Expected Behaviour**

Document purpose: Define every test scenario the backend must pass **before implementation begins**, so the expected behaviour is unambiguous. Tests are organized by category and cross-referenced to business rules. This document also incorporates the PRD's reviewer test script as an end-to-end acceptance test suite.

Derived from the [PRD](./PRD.md), [Business Rules](./BUSINESS_RULES.md), and [API Specification](./API_SPECIFICATION.md).

> **Implementation note:** This document describes **what** to test and **what to expect**. The actual test code lives in `tests/` using Jest + Supertest. Each test ID maps to one or more `it()` blocks.

---

## Table of Contents

1. [Test Strategy Overview](#1-test-strategy-overview)
2. [Test Data Setup](#2-test-data-setup)
3. [Authentication Tests](#3-authentication-tests)
4. [Authorization & RBAC Tests](#4-authorization--rbac-tests)
5. [User Management Tests](#5-user-management-tests)
6. [Expense CRUD Tests](#6-expense-crud-tests)
7. [Expense Validation Tests](#7-expense-validation-tests)
8. [Workflow Engine Tests](#8-workflow-engine-tests)
9. [Workflow Threshold Edge Cases](#9-workflow-threshold-edge-cases)
10. [Concurrency & Idempotency Tests](#10-concurrency--idempotency-tests)
11. [Audit History Tests](#11-audit-history-tests)
12. [Dashboard Tests](#12-dashboard-tests)
13. [SSE Real-Time Tests](#13-sse-real-time-tests)
14. [Error Handling Tests](#14-error-handling-tests)
15. [Search, Filter, Sort & Pagination Tests](#15-search-filter-sort--pagination-tests)
16. [PRD Reviewer Test Script (E2E Acceptance)](#16-prd-reviewer-test-script-e2e-acceptance)

---

## 1. Test Strategy Overview

### 1.1 Test Types

| Type | Tool | Location | Purpose |
|---|---|---|---|
| Unit | Jest | `tests/unit/` | Service methods, middleware, utilities in isolation with mocked dependencies |
| Integration | Jest + Supertest | `tests/integration/` | Full HTTP request → database → response cycle against a real test database |
| E2E Acceptance | Jest + Supertest | `tests/integration/e2e.test.ts` | PRD reviewer script reproduced as an automated sequential test |

### 1.2 Coverage Targets

| Metric | Minimum |
|---|---|
| Line coverage | 80% |
| Branch coverage | 70% |
| Function coverage | 80% |
| Statement coverage | 80% |

### 1.3 Test Naming Convention

```
tests/
├── unit/
│   ├── services/
│   │   ├── auth.service.test.ts
│   │   ├── expense.service.test.ts
│   │   └── workflow.service.test.ts
│   └── middleware/
│       ├── authenticate.test.ts
│       ├── authorize.test.ts
│       └── validate.test.ts
├── integration/
│   ├── auth.test.ts
│   ├── users.test.ts
│   ├── expenses.test.ts
│   ├── workflow.test.ts
│   ├── history.test.ts
│   ├── dashboard.test.ts
│   ├── sse.test.ts
│   └── e2e.test.ts          # PRD reviewer script
└── helpers/
    ├── setup.ts              # DB lifecycle (truncate between tests)
    └── factories.ts          # Create test users, expenses, tokens
```

---

## 2. Test Data Setup

### 2.1 Test Users

| Variable | Name | Email | Password | Role | Status |
|---|---|---|---|---|---|
| `userJohn` | John Doe | john@example.com | password123 | USER | ACTIVE |
| `userJane` | Jane Smith | jane@example.com | password123 | USER | ACTIVE |
| `adminUser` | Admin User | admin@example.com | admin123 | ADMIN | ACTIVE |
| `inactiveUser` | Inactive User | inactive@example.com | password123 | USER | INACTIVE |

### 2.2 Helper Functions

```typescript
// factories.ts
function createTestUser(overrides?: Partial<User>): Promise<User>
function createTestExpense(userId: number, overrides?: Partial<Expense>): Promise<Expense>
function getAuthToken(email: string, password: string): Promise<string>
function createAndSubmitExpense(userId: number, amount: number): Promise<Expense>
```

### 2.3 Lifecycle

- **Before all:** Run migrations, seed test users
- **Before each:** Truncate `expense_history` and `expenses` tables (preserve users)
- **After all:** Disconnect Prisma, optionally drop test database

---

## 3. Authentication Tests

**File:** `tests/integration/auth.test.ts`

| Test ID | Scenario | Method | Endpoint | Request | Expected Status | Expected Body | Business Rule |
|---|---|---|---|---|---|---|---|
| `AUTH-001` | Valid login with correct credentials | POST | `/api/auth/login` | `{ email: "john@example.com", password: "password123" }` | 200 | `success: true`, `data.token` is a non-empty string, `data.user.id` exists, `data.user.role === "USER"`, no `password_hash` field | `AUTH-1`, `AUTH-4` |
| `AUTH-002` | Invalid password | POST | `/api/auth/login` | `{ email: "john@example.com", password: "wrong" }` | 401 | `error.code === "UNAUTHORIZED"`, `error.message === "Invalid email or password"` | `AUTH-2` |
| `AUTH-003` | Non-existent email | POST | `/api/auth/login` | `{ email: "nobody@example.com", password: "any" }` | 401 | `error.message === "Invalid email or password"` (same generic message) | `AUTH-2` |
| `AUTH-004` | Missing email field | POST | `/api/auth/login` | `{ password: "password123" }` | 400 | `error.code === "BAD_REQUEST"`, `error.details` contains field `email` | `AUTH-1` |
| `AUTH-005` | Missing password field | POST | `/api/auth/login` | `{ email: "john@example.com" }` | 400 | `error.details` contains field `password` | `AUTH-1` |
| `AUTH-006` | Empty request body | POST | `/api/auth/login` | `{}` | 400 | `error.details` contains both `email` and `password` | `AUTH-1` |
| `AUTH-007` | Invalid email format | POST | `/api/auth/login` | `{ email: "not-an-email", password: "pass" }` | 400 | `error.details` contains field `email` | `VAL-1` |
| `AUTH-008` | Inactive user login | POST | `/api/auth/login` | `{ email: "inactive@example.com", password: "password123" }` | 401 | `error.message === "Account is inactive"` | `AUTH-3` |
| `AUTH-009` | Valid /me with token | GET | `/api/auth/me` | Bearer token from AUTH-001 | 200 | `data.id`, `data.name`, `data.email`, `data.role` present; no `password_hash` | `AUTH-9`, `AUTH-10` |
| `AUTH-010` | /me without Authorization header | GET | `/api/auth/me` | No header | 401 | `error.message === "Missing or malformed authorization header"` | `AUTH-8` |
| `AUTH-011` | /me with expired token | GET | `/api/auth/me` | Expired JWT | 401 | `error.message === "Invalid or expired token"` | `AUTH-7` |
| `AUTH-012` | /me with malformed token | GET | `/api/auth/me` | `Bearer invalid.token.here` | 401 | `error.message === "Invalid or expired token"` | `AUTH-7` |
| `AUTH-013` | /me with Bearer prefix missing | GET | `/api/auth/me` | `Authorization: <token>` (no Bearer) | 401 | `error.message === "Missing or malformed authorization header"` | `AUTH-8` |
| `AUTH-014` | Login returns user without password_hash | POST | `/api/auth/login` | Valid credentials | 200 | `data.user` does not contain key `password_hash` or `passwordHash` | `AUTH-10` |
| `AUTH-015` | Admin login | POST | `/api/auth/login` | `{ email: "admin@example.com", password: "admin123" }` | 200 | `data.user.role === "ADMIN"` | `AUTH-4` |

---

## 4. Authorization & RBAC Tests

**File:** `tests/integration/auth.test.ts` or `tests/integration/rbac.test.ts`

| Test ID | Scenario | Method | Endpoint | Actor | Expected Status | Expected Message | Business Rule |
|---|---|---|---|---|---|---|---|
| `RBAC-001` | USER calls admin-only GET /users | GET | `/api/users` | USER token | 403 | `"Insufficient permissions"` | `AUTHZ-5` |
| `RBAC-002` | USER calls admin-only GET /users/:id | GET | `/api/users/1` | USER token | 403 | `"Insufficient permissions"` | `AUTHZ-5` |
| `RBAC-003` | USER calls admin-only PATCH /users/:id | PATCH | `/api/users/1` | USER token | 403 | `"Insufficient permissions"` | `AUTHZ-5` |
| `RBAC-004` | USER calls POST /expenses/:id/approve | POST | `/api/expenses/:id/approve` | USER token | 403 | `"Insufficient permissions"` | `AUTHZ-4` |
| `RBAC-005` | USER calls POST /expenses/:id/reject | POST | `/api/expenses/:id/reject` | USER token | 403 | `"Insufficient permissions"` | `AUTHZ-4` |
| `RBAC-006` | USER accesses another user's expense detail | GET | `/api/expenses/:id` | USER token (John), expense owned by Jane | 403 | `"You can only access your own expenses"` | `OWN-2` |
| `RBAC-007` | USER edits another user's expense | PATCH | `/api/expenses/:id` | USER token (John), expense owned by Jane | 403 | `"You can only access your own expenses"` | `EXP-EDIT-2` |
| `RBAC-008` | USER deletes another user's expense | DELETE | `/api/expenses/:id` | USER token (John), expense owned by Jane | 403 | `"You can only access your own expenses"` | `EXP-DEL-2` |
| `RBAC-009` | USER submits another user's expense | POST | `/api/expenses/:id/submit` | USER token (John), expense owned by Jane | 403 | `"You can only access your own expenses"` | `OWN-2` |
| `RBAC-010` | USER views another user's expense history | GET | `/api/expenses/:id/history` | USER token (John), expense owned by Jane | 403 | `"You can only access your own expenses"` | `OWN-2` |
| `RBAC-011` | ADMIN accesses any user's expense | GET | `/api/expenses/:id` | ADMIN token, expense owned by John | 200 | Returns expense data | `OWN-3` |
| `RBAC-012` | ADMIN edits any DRAFT expense | PATCH | `/api/expenses/:id` | ADMIN token, expense owned by John | 200 | Returns updated expense | `EXP-EDIT-3` |
| `RBAC-013` | ADMIN cannot approve own expense | POST | `/api/expenses/:id/approve` | ADMIN token, expense owned by admin | 403 | `"Cannot approve your own expense"` | `AUTHZ-6` |
| `RBAC-014` | ADMIN cannot reject own expense | POST | `/api/expenses/:id/reject` | ADMIN token, expense owned by admin | 403 | `"Cannot reject your own expense"` | `AUTHZ-7` |
| `RBAC-015` | USER list shows only own expenses | GET | `/api/expenses` | USER token (John) | 200 | All returned expenses have `employeeId === john.id` | `CRUD-R-1` |
| `RBAC-016` | ADMIN list shows all expenses | GET | `/api/expenses` | ADMIN token | 200 | Returns expenses from multiple users | `CRUD-R-2` |

---

## 5. User Management Tests

**File:** `tests/integration/users.test.ts`

| Test ID | Scenario | Method | Endpoint | Actor | Expected Status | Expected Body | Business Rule |
|---|---|---|---|---|---|---|---|
| `USR-001` | Admin lists all users | GET | `/api/users` | ADMIN | 200 | `data` is array, each user has id/name/email/role/status, no `password_hash` | `USR-1`, `USR-6` |
| `USR-002` | Admin gets user by ID | GET | `/api/users/:id` | ADMIN | 200 | Single user object, no `password_hash` | `USR-2` |
| `USR-003` | Admin gets non-existent user | GET | `/api/users/999` | ADMIN | 404 | `"User not found"` | — |
| `USR-004` | Admin updates user status | PATCH | `/api/users/:id` | ADMIN | 200 | `data.status === "INACTIVE"` | `USR-8` |
| `USR-005` | Admin updates user role | PATCH | `/api/users/:id` | ADMIN | 200 | `data.role === "ADMIN"` | `USR-3` |
| `USR-006` | Pagination returns correct meta | GET | `/api/users?page=1&pageSize=2` | ADMIN | 200 | `meta.page === 1`, `meta.pageSize === 2`, `meta.totalCount >= 3` | — |

---

## 6. Expense CRUD Tests

**File:** `tests/integration/expenses.test.ts`

### 6.1 Create

| Test ID | Scenario | Method | Endpoint | Request | Expected Status | Expected Body | Business Rule |
|---|---|---|---|---|---|---|---|
| `EXP-001` | Create valid expense | POST | `/api/expenses` | Full valid body, amount: 2500 | 201 | `data.status === "DRAFT"`, `data.employeeId === user.id`, `data.createdBy === user.id` | `EXP-CREATE-1`, `EXP-CREATE-2`, `EXP-CREATE-3` |
| `EXP-002` | Create expense — negative amount | POST | `/api/expenses` | `amount: -100` | 400 | `error.details` includes field `amount` | `CUR-3` |
| `EXP-003` | Create expense — zero amount | POST | `/api/expenses` | `amount: 0` | 400 | `error.details` includes field `amount` with "greater than zero" | `CUR-3` |
| `EXP-004` | Create expense — missing title | POST | `/api/expenses` | No `title` field | 400 | `error.details` includes field `title` | `CRUD-C-2` |
| `EXP-005` | Create expense — missing all fields | POST | `/api/expenses` | `{}` | 400 | `error.details` includes all required fields | `CRUD-C-2` |
| `EXP-006` | Create expense — invalid priority | POST | `/api/expenses` | `priority: "URGENT"` | 400 | `error.details` includes field `priority` | `VAL-1` |
| `EXP-007` | Create expense — client-sent status is ignored | POST | `/api/expenses` | `status: "COMPLETED"` in body | 201 | `data.status === "DRAFT"` (server overrides) | `EXP-CREATE-1`, `CRUD-C-3` |
| `EXP-008` | Create expense — initial CREATED history entry exists | POST | `/api/expenses` | Valid body | 201 | Fetch history → 1 entry with `fromStatus: null`, `toStatus: "DRAFT"`, `action: "CREATED"` | `EXP-CREATE-4` |
| `EXP-009` | Create expense as ADMIN | POST | `/api/expenses` | Valid body, ADMIN token | 201 | `data.status === "DRAFT"`, `data.employeeId === admin.id` | `CRUD-C-1` |

### 6.2 Read

| Test ID | Scenario | Method | Endpoint | Actor | Expected Status | Expected Body | Business Rule |
|---|---|---|---|---|---|---|---|
| `EXP-010` | Get own expense by ID | GET | `/api/expenses/:id` | Owner | 200 | Full expense object with `employee` relation | `CRUD-R-9` |
| `EXP-011` | Get non-existent expense | GET | `/api/expenses/999` | Any | 404 | `"Expense not found"` | `CRUD-R-11` |
| `EXP-012` | List returns pagination meta | GET | `/api/expenses` | Any | 200 | `meta.page`, `meta.pageSize`, `meta.totalCount`, `meta.totalPages` all present | `CRUD-R-8` |
| `EXP-013` | Empty list returns empty array | GET | `/api/expenses` | User with no expenses | 200 | `data: []`, `meta.totalCount === 0` | — |

### 6.3 Update

| Test ID | Scenario | Method | Endpoint | Request | Expected Status | Expected Body | Business Rule |
|---|---|---|---|---|---|---|---|
| `EXP-014` | Update DRAFT expense — valid | PATCH | `/api/expenses/:id` | `{ amount: 5000 }` on DRAFT expense | 200 | `data.amount === 5000` | `CRUD-U-1`, `CRUD-U-4` |
| `EXP-015` | Update DRAFT expense — partial (title only) | PATCH | `/api/expenses/:id` | `{ title: "New Title" }` | 200 | `data.title === "New Title"`, other fields unchanged | `CRUD-U-4` |
| `EXP-016` | Update non-DRAFT expense (SUBMITTED) | PATCH | `/api/expenses/:id` | Any update on SUBMITTED expense | 409 | `"Expense can only be edited in DRAFT status"` | `EXP-EDIT-1` |
| `EXP-017` | Update non-DRAFT expense (COMPLETED) | PATCH | `/api/expenses/:id` | Any update on COMPLETED expense | 409 | `"Expense can only be edited in DRAFT status"` | `EXP-EDIT-1` |
| `EXP-018` | Update expense — status field stripped | PATCH | `/api/expenses/:id` | `{ status: "COMPLETED" }` on DRAFT | 200 | `data.status === "DRAFT"` (unchanged) | `EXP-EDIT-4` |

### 6.4 Delete

| Test ID | Scenario | Method | Endpoint | Expected Status | Expected Body | Business Rule |
|---|---|---|---|---|---|---|
| `EXP-019` | Delete DRAFT expense | DELETE | `/api/expenses/:id` | 200 | `data.message === "Expense deleted"` | `CRUD-D-1` |
| `EXP-020` | Deleted expense no longer exists | GET | `/api/expenses/:id` (after delete) | 404 | `"Expense not found"` | `CRUD-D-4` |
| `EXP-021` | Delete COMPLETED expense | DELETE | `/api/expenses/:id` | 409 | `"Expense can only be deleted in DRAFT status"` | `EXP-DEL-1` |
| `EXP-022` | Delete APPROVAL_REQUIRED expense | DELETE | `/api/expenses/:id` | 409 | `"Expense can only be deleted in DRAFT status"` | `EXP-DEL-1` |

---

## 7. Expense Validation Tests

**File:** `tests/integration/expenses.test.ts` (validation describe block)

| Test ID | Scenario | Field | Invalid Value | Expected Status | Expected Detail | Business Rule |
|---|---|---|---|---|---|---|
| `VAL-001` | Title too long | `title` | 256-char string | 400 | `field: "title"` | `VAL-1` |
| `VAL-002` | Department empty string | `department` | `""` | 400 | `field: "department"` | `VAL-1` |
| `VAL-003` | Category empty string | `category` | `""` | 400 | `field: "category"` | `VAL-1` |
| `VAL-004` | Amount is a string | `amount` | `"not-a-number"` | 400 | `field: "amount"` | `VAL-1` |
| `VAL-005` | Invalid date format | `expenseDate` | `"not-a-date"` | 400 | `field: "expenseDate"` | `VAL-1` |
| `VAL-006` | Priority is invalid enum | `priority` | `"CRITICAL"` | 400 | `field: "priority"` | `VAL-1` |
| `VAL-007` | Multiple validation errors returned | Multiple | Missing title + zero amount | 400 | `error.details.length >= 2` | `VAL-3` |
| `VAL-008` | Rejection without comment | `comments` | Missing field on reject | 400 | `field: "comments"`, `"Rejection comment is required"` | `REJ-3` |
| `VAL-009` | Rejection with empty comment | `comments` | `""` | 400 | `field: "comments"` | `REJ-3` |
| `VAL-010` | Query: invalid sortBy value | `sortBy` | `"invalid_column"` | 400 | Validation error | `VAL-1` |
| `VAL-011` | Query: pageSize exceeds 100 | `pageSize` | `200` | 400 | Validation error | `CRUD-R-7` |
| `VAL-012` | Query: page is 0 | `page` | `0` | 400 | Validation error | `CRUD-R-7` |
| `VAL-013` | Query: negative page | `page` | `-1` | 400 | Validation error | `CRUD-R-7` |

---

## 8. Workflow Engine Tests

**File:** `tests/integration/workflow.test.ts`

### 8.1 Submit — Auto-Approval Path (amount < ₹5,000)

| Test ID | Scenario | Setup | Action | Expected Status | Expected Body | Business Rule |
|---|---|---|---|---|---|---|
| `WF-001` | Submit ₹4,999 expense → auto-approved | Create DRAFT, amount: 4999 | POST `/expenses/:id/submit` as owner | 200 | `data.status === "COMPLETED"` | `AUTO-2`, `AUTO-4`, `AUTO-6` |
| `WF-001a` | Auto-approved expense has 5 history entries | After WF-001 | GET `/expenses/:id/history` | 200 | 5 entries: CREATED, SUBMITTED, PROCESSING, AUTO_APPROVED, COMPLETED | `AUTO-5` |
| `WF-001b` | Auto-approval history actions are correct | After WF-001 | GET `/expenses/:id/history` | 200 | Actions in order: `CREATED`, `SUBMITTED`, `PROCESSING`, `AUTO_APPROVED`, `COMPLETED` | `AUTO-5`, `HIST-1` |

### 8.2 Submit — Manual Approval Path (amount >= ₹5,000)

| Test ID | Scenario | Setup | Action | Expected Status | Expected Body | Business Rule |
|---|---|---|---|---|---|---|
| `WF-002` | Submit ₹5,000 expense → approval required | Create DRAFT, amount: 5000 | POST `/expenses/:id/submit` as owner | 200 | `data.status === "APPROVAL_REQUIRED"` | `AUTO-2` |
| `WF-002a` | Manual-path expense has 4 history entries | After WF-002 | GET `/expenses/:id/history` | 200 | 4 entries: CREATED, SUBMITTED, PROCESSING, APPROVAL_REQUESTED | — |
| `WF-002b` | Submit ₹12,500 expense → approval required | Create DRAFT, amount: 12500 | POST `/expenses/:id/submit` as owner | 200 | `data.status === "APPROVAL_REQUIRED"` | `AUTO-2` |

### 8.3 Admin Approve

| Test ID | Scenario | Setup | Action | Expected Status | Expected Body | Business Rule |
|---|---|---|---|---|---|---|
| `WF-003` | Admin approves APPROVAL_REQUIRED expense | Submit ₹5,000 expense (by John) | POST `/expenses/:id/approve` as ADMIN | 200 | `data.status === "COMPLETED"` | `APPR-1`, `APPR-4` |
| `WF-003a` | Approved expense has 6 total history entries | After WF-003 | GET `/expenses/:id/history` | 200 | 6 entries, last two: APPROVED (admin), COMPLETED (system) | `APPR-5` |
| `WF-003b` | Approve with optional comment | Submit expense | POST `/expenses/:id/approve` with `{ comments: "Looks good" }` | 200 | History entry for APPROVED has `comments === "Looks good"` | `APPR-6` |

### 8.4 Admin Reject

| Test ID | Scenario | Setup | Action | Expected Status | Expected Body | Business Rule |
|---|---|---|---|---|---|---|
| `WF-004` | Admin rejects without comment | Submit ₹5,000 expense | POST `/expenses/:id/reject` with `{}` | 400 | `"Rejection comment is required"` | `REJ-3` |
| `WF-005` | Admin rejects with comment | Submit ₹5,000 expense | POST `/expenses/:id/reject` with `{ comments: "Missing receipts" }` | 200 | `data.status === "REJECTED"` | `REJ-5` |
| `WF-005a` | Rejection comment preserved in history | After WF-005 | GET `/expenses/:id/history` | 200 | Last entry has `action: "REJECTED"`, `comments: "Missing receipts"` | `REJ-7` |
| `WF-005b` | Rejected expense is terminal — no further submit | After WF-005 | POST `/expenses/:id/submit` | 409 | `"Cannot transition from REJECTED to SUBMITTED"` | `REJ-8` |
| `WF-005c` | Rejected expense is terminal — no further approve | After WF-005 | POST `/expenses/:id/approve` as ADMIN | 409 | Cannot transition | `REJ-8` |

### 8.5 Invalid Transitions

| Test ID | Scenario | Setup | Action | Expected Status | Expected Message | Business Rule |
|---|---|---|---|---|---|---|
| `WF-008` | Submit already SUBMITTED expense | Expense in SUBMITTED state | POST `/expenses/:id/submit` | 409 | `"Cannot transition from SUBMITTED to SUBMITTED"` | `WF-TRANS-1` |
| `WF-009` | Submit COMPLETED expense | Expense in COMPLETED state | POST `/expenses/:id/submit` | 409 | Contains `"Cannot transition from COMPLETED"` | `WF-TRANS-1` |
| `WF-010` | Approve DRAFT expense | DRAFT expense | POST `/expenses/:id/approve` as ADMIN | 409 | Contains `"Cannot transition from DRAFT"` | `APPR-2` |
| `WF-011` | Approve COMPLETED expense | COMPLETED expense | POST `/expenses/:id/approve` as ADMIN | 409 | Contains `"Cannot transition from COMPLETED"` | `APPR-2` |
| `WF-012` | Reject DRAFT expense | DRAFT expense | POST `/expenses/:id/reject` as ADMIN | 409 | Contains `"Cannot transition from DRAFT"` | `REJ-2` |
| `WF-013` | Reject COMPLETED expense | COMPLETED expense | POST `/expenses/:id/reject` as ADMIN | 409 | Contains `"Cannot transition from COMPLETED"` | `REJ-2` |

---

## 9. Workflow Threshold Edge Cases

**File:** `tests/integration/workflow.test.ts` (threshold describe block)

| Test ID | Scenario | Amount | Expected Final Status | Business Rule |
|---|---|---|---|---|
| `THRESH-001` | Minimum possible amount | ₹0.01 | `COMPLETED` (auto) | `AUTO-2` |
| `THRESH-002` | Just below threshold | ₹4,999.99 | `COMPLETED` (auto) | `AUTO-2` |
| `THRESH-003` | Exactly at threshold | ₹5,000.00 | `APPROVAL_REQUIRED` | `AUTO-2` |
| `THRESH-004` | Just above threshold | ₹5,000.01 | `APPROVAL_REQUIRED` | `AUTO-2` |
| `THRESH-005` | Large amount | ₹99,999.99 | `APPROVAL_REQUIRED` | `AUTO-2` |

---

## 10. Concurrency & Idempotency Tests

**File:** `tests/integration/workflow.test.ts` (concurrency describe block)

| Test ID | Scenario | Setup | Action | Expected Result | Business Rule |
|---|---|---|---|---|---|
| `WF-006` | Duplicate approval attempt | Submit ₹5,000 expense, approve it | POST `/expenses/:id/approve` again | 409 — cannot transition from COMPLETED | `TXN-5` |
| `WF-006a` | Duplicate submit attempt | Create DRAFT, submit it | POST `/expenses/:id/submit` again | 409 — expense is no longer DRAFT | `TXN-4` |
| `WF-007` | Concurrent approve and reject — only one succeeds | Submit ₹5,000 expense | Fire approve and reject in parallel | Exactly one returns 200, the other returns 409. Final status is either COMPLETED or REJECTED, never both | `TXN-3`, `TXN-5` |
| `CONC-001` | Double-delete attempt | Create DRAFT, delete it | DELETE again | 404 (expense no longer exists) | — |

---

## 11. Audit History Tests

**File:** `tests/integration/history.test.ts`

| Test ID | Scenario | Setup | Action | Expected Result | Business Rule |
|---|---|---|---|---|---|
| `AUDIT-001` | Workflow transition creates history | Create + submit expense | GET `/expenses/:id/history` | At least 2 entries (CREATED + submit chain) | `HIST-1` |
| `AUDIT-002` | History is chronologically ordered | Full workflow (create → submit → approve) | GET `/expenses/:id/history` | `created_at` values are ascending | `HIST-6` |
| `AUDIT-003` | First entry has null fromStatus | Create expense | GET `/expenses/:id/history` | First entry: `fromStatus === null`, `toStatus === "DRAFT"`, `action === "CREATED"` | `HIST-8` |
| `AUDIT-004` | Each entry includes performer name | Create + submit | GET `/expenses/:id/history` | Every entry has `performer.id` and `performer.name` | `HIST-7` |
| `AUDIT-005` | Rejection comment in history | Submit + reject with "Bad receipt" | GET `/expenses/:id/history` | REJECTED entry has `comments === "Bad receipt"` | `HIST-5`, `REJ-7` |
| `AUDIT-006` | Auto-approval records correct actions | Submit ₹2,500 expense | GET `/expenses/:id/history` | Contains `AUTO_APPROVED` action (not `APPROVED`) | `AUTO-7`, `HIST-SYS-2` |
| `AUDIT-007` | Manual approval records APPROVED action | Submit ₹5,000 + admin approves | GET `/expenses/:id/history` | Contains `APPROVED` action performed by admin user | `HIST-3` |
| `AUDIT-008` | History for non-existent expense | — | GET `/expenses/999/history` | 404 | `CRUD-R-11` |
| `AUDIT-009` | USER cannot view another user's history | Jane's expense | GET as John | 403 | `OWN-2` |
| `AUDIT-010` | ADMIN can view any expense's history | John's expense | GET as ADMIN | 200 | `OWN-3` |

---

## 12. Dashboard Tests

**File:** `tests/integration/dashboard.test.ts`

| Test ID | Scenario | Setup | Actor | Expected Result | Business Rule |
|---|---|---|---|---|---|
| `DASH-001` | USER sees own stats only | John has 3 expenses, Jane has 2 | GET `/dashboard/stats` as John | `totalExpenses === 3` | `DASH-2` |
| `DASH-002` | ADMIN sees all stats | John has 3 expenses, Jane has 2 | GET `/dashboard/stats` as ADMIN | `totalExpenses === 5` | `DASH-3` |
| `DASH-003` | All 8 status keys present | No expenses in some statuses | GET `/dashboard/stats` | `byStatus` has keys: DRAFT, SUBMITTED, PROCESSING, APPROVAL_REQUIRED, APPROVED, REJECTED, COMPLETED, FAILED | `DASH-5` |
| `DASH-004` | Counts match database | Create 2 DRAFT, submit 1 (auto-approve) | GET `/dashboard/stats` | `byStatus.DRAFT === 1`, `byStatus.COMPLETED === 1` | `DASH-1` |
| `DASH-005` | totalAmount is correct | Expenses: ₹1000, ₹2000, ₹3000 | GET `/dashboard/stats` | `totalAmount === 6000` | `DASH-1` |
| `DASH-006` | Empty dashboard (new user) | No expenses for user | GET `/dashboard/stats` as that user | `totalExpenses === 0`, `totalAmount === 0`, all status counts === 0 | `DASH-5` |
| `DASH-007` | Unauthenticated request | — | GET `/dashboard/stats` with no token | 401 | `AUTH-6` |

---

## 13. SSE Real-Time Tests

**File:** `tests/integration/sse.test.ts`

| Test ID | Scenario | Setup | Action | Expected Result | Business Rule |
|---|---|---|---|---|---|
| `SSE-001` | Expense status change triggers event | Connect to SSE, submit an expense | Observe stream | Receives `expense_status_change` event with correct `expenseId`, `fromStatus`, `toStatus` | `SSE-1`, `SSE-4` |
| `SSE-002` | Auto-approval emits single event | Connect to SSE, submit ₹2,500 expense | Observe stream | Receives exactly 1 `expense_status_change` event (not 4) with `toStatus: "COMPLETED"` | `SSE-3` |
| `SSE-003` | Admin approval emits event | Connect to SSE, admin approves | Observe stream | Receives event with `toStatus: "COMPLETED"` | `SSE-1` |
| `SSE-004` | Admin rejection emits event | Connect to SSE, admin rejects | Observe stream | Receives event with `toStatus: "REJECTED"` | `SSE-1` |
| `SSE-005` | Connected event on connection | Open SSE connection | — | First event is `event: connected` with `data: {}` | — |
| `SSE-006` | Unauthenticated SSE connection | No token | GET `/events/stream` | 401 | `SSE-5` |
| `SSE-007` | Token via query parameter works | `?token=<jwt>` | GET `/events/stream?token=...` | 200, receives `connected` event | `SSE-5` |

---

## 14. Error Handling Tests

**File:** `tests/integration/errors.test.ts`

| Test ID | Scenario | Method | Endpoint | Expected Status | Expected Body | Business Rule |
|---|---|---|---|---|---|---|
| `ERR-001` | Non-existent route | GET | `/api/nonexistent` | 404 | Standard error envelope | — |
| `ERR-002` | Non-existent expense | GET | `/api/expenses/999999` | 404 | `"Expense not found"` | — |
| `ERR-003` | Non-existent user | GET | `/api/users/999999` (as ADMIN) | 404 | `"User not found"` | — |
| `ERR-004` | Invalid expense ID format | GET | `/api/expenses/abc` | 400 | Validation error on `id` param | `VAL-1` |
| `ERR-005` | Malformed JSON body | POST | `/api/expenses` with `{invalid json` | 400 | Parse error | — |
| `ERR-006` | Error response has consistent envelope | Any failing request | — | — | `success: false`, `error.code`, `error.message` always present | `ERR-5` |
| `ERR-007` | Auth errors do not reveal email existence | POST | `/api/auth/login` with wrong email | 401 | Same message as wrong password: `"Invalid email or password"` | `ERR-2` |

---

## 15. Search, Filter, Sort & Pagination Tests

**File:** `tests/integration/expenses.test.ts` (query describe block)

### 15.1 Search

| Test ID | Scenario | Query | Expected Result | Business Rule |
|---|---|---|---|---|
| `QUERY-001` | Search by title | `?search=Travel` | Returns expenses with "Travel" in title | `CRUD-R-3` |
| `QUERY-002` | Search by description | `?search=client meeting` | Returns expenses with "client meeting" in description | `CRUD-R-3` |
| `QUERY-003` | Search is case-insensitive | `?search=TRAVEL` | Same results as `?search=travel` | `CRUD-R-3` |
| `QUERY-004` | Search with no matches | `?search=xyznonexistent` | `data: []`, `meta.totalCount === 0` | — |

### 15.2 Filters

| Test ID | Scenario | Query | Expected Result | Business Rule |
|---|---|---|---|---|
| `QUERY-005` | Filter by status | `?status=DRAFT` | All returned expenses have `status === "DRAFT"` | `CRUD-R-4` |
| `QUERY-006` | Filter by department | `?department=Sales` | All returned expenses have `department === "Sales"` | `CRUD-R-5` |
| `QUERY-007` | Combined status + department | `?status=DRAFT&department=Engineering` | Returns only DRAFT expenses in Engineering | `CRUD-R-4`, `CRUD-R-5` |
| `QUERY-008` | Combined search + status | `?search=Travel&status=DRAFT` | Returns DRAFT expenses matching "Travel" | `CRUD-R-3`, `CRUD-R-4` |
| `QUERY-009` | Filter with no results | `?status=FAILED` (no FAILED expenses) | `data: []` | — |

### 15.3 Sorting

| Test ID | Scenario | Query | Expected Result | Business Rule |
|---|---|---|---|---|
| `QUERY-010` | Sort by amount ascending | `?sortBy=amount&sortOrder=asc` | First item has smallest amount | `CRUD-R-6` |
| `QUERY-011` | Sort by amount descending | `?sortBy=amount&sortOrder=desc` | First item has largest amount | `CRUD-R-6` |
| `QUERY-012` | Sort by created_at (default) | No sortBy param | Sorted by `created_at desc` (newest first) | `CRUD-R-6` |
| `QUERY-013` | Sort by title | `?sortBy=title&sortOrder=asc` | Alphabetical order | `CRUD-R-6` |

### 15.4 Pagination

| Test ID | Scenario | Query | Expected Result | Business Rule |
|---|---|---|---|---|
| `QUERY-014` | First page | `?page=1&pageSize=2` | `data.length <= 2`, `meta.page === 1` | `CRUD-R-7` |
| `QUERY-015` | Second page | `?page=2&pageSize=2` | Different items than page 1 | `CRUD-R-7` |
| `QUERY-016` | Page beyond data | `?page=999&pageSize=10` | `data: []`, `meta.totalCount` unchanged | `CRUD-R-7` |
| `QUERY-017` | Default pagination | No page/pageSize params | `meta.page === 1`, `meta.pageSize === 10` | `CRUD-R-7` |
| `QUERY-018` | totalPages calculation | 5 expenses, `?pageSize=2` | `meta.totalPages === 3` (ceil(5/2)) | `CRUD-R-8` |

---

## 16. PRD Reviewer Test Script (E2E Acceptance)

**File:** `tests/integration/e2e.test.ts`

This test reproduces the exact reviewer script from the PRD as a single sequential test suite. Each step depends on the previous step's outcome. All steps run against a fresh database with only seed data.

### Setup

```
Given: Database has seed data (3 users: John, Jane, Admin; 0 test expenses)
```

| Step | Test ID | Action | Expected Result | PRD Reference |
|---|---|---|---|---|
| 1 | `E2E-001` | Login as User (`john@example.com` / `password123`) | 200 — JWT token received, `role === "USER"` | "Login as User" |
| 2 | `E2E-002` | Create expense below ₹5,000 (`amount: 2500`, title: "Office Supplies") | 201 — `status === "DRAFT"`, persisted in DB | "Create an expense below ₹5,000" |
| 3 | `E2E-003` | Verify expense appears in list (`GET /expenses`) | 200 — expense with matching title and amount present in `data` array | "Verify it is persisted and appears in the list" |
| 4 | `E2E-004` | Submit the low-value expense | 200 — `status === "COMPLETED"` (auto-approved) | "Submit it and verify the expected workflow transition" |
| 5 | `E2E-005` | Verify expense is persisted with COMPLETED status after "refresh" (re-fetch) | 200 — `GET /expenses/:id` returns `status === "COMPLETED"` | Implicit: persistence check |
| 6 | `E2E-006` | Create expense at ₹5,000 (`amount: 5000`, title: "Client Dinner") | 201 — `status === "DRAFT"` | "Create an expense at/above ₹5,000" |
| 7 | `E2E-007` | Submit the ₹5,000 expense | 200 — `status === "APPROVAL_REQUIRED"` | "Submit it and verify Approval Required" |
| 8 | `E2E-008` | Login as Admin (`admin@example.com` / `admin123`) | 200 — JWT token received, `role === "ADMIN"` | "Login as Admin" |
| 9 | `E2E-009` | Admin approves the pending expense | 200 — `status === "COMPLETED"` | "Approve the expense and verify Completed" |
| 10 | `E2E-010` | Verify approved expense history is correct | 200 — history entries show CREATED → SUBMITTED → PROCESSING → APPROVAL_REQUIRED → APPROVED → COMPLETED | "Verify all states/history remain correct" |
| 11 | `E2E-011` | Create another expense ≥ ₹5,000 as User (`amount: 8750`, title: "Team Dinner") | 201 — `status === "DRAFT"` | Prep for rejection test |
| 12 | `E2E-012` | Submit the new expense as User | 200 — `status === "APPROVAL_REQUIRED"` | Prep for rejection test |
| 13 | `E2E-013` | Admin rejects with comment: `"Missing receipts"` | 200 — `status === "REJECTED"` | "Reject it with a comment" |
| 14 | `E2E-014` | Verify rejection history includes comment | 200 — history entry with `action: "REJECTED"`, `comments: "Missing receipts"` | "Verify all states/history remain correct" |
| 15 | `E2E-015` | Re-fetch all expenses and verify states are persistent | 200 — first expense is COMPLETED, second is COMPLETED, third is REJECTED | "Refresh the browser and verify all states/history remain correct" |
| 16 | `E2E-016` | User attempts to approve an expense (direct API call) | 403 — `"Insufficient permissions"` | "Attempt an admin API operation as a User and verify 403" |
| 17 | `E2E-017` | User attempts to reject an expense (direct API call) | 403 — `"Insufficient permissions"` | Same authorization verification |
| 18 | `E2E-018` | Check dashboard stats as Admin | 200 — `totalExpenses >= 3`, `byStatus.COMPLETED >= 2`, `byStatus.REJECTED >= 1` | "Check dashboard counts against database-backed data" |
| 19 | `E2E-019` | Check dashboard stats as User (scoped) | 200 — `totalExpenses` matches John's expenses only | "Check dashboard counts against database-backed data" |
| 20 | `E2E-020` | Search expenses by title | 200 — `?search=Dinner` returns matching results | "Verify search/filter/pagination" |
| 21 | `E2E-021` | Filter expenses by status | 200 — `?status=REJECTED` returns only rejected expenses | "Verify search/filter/pagination" |
| 22 | `E2E-022` | Paginate expenses | 200 — `?page=1&pageSize=1` returns 1 item with correct `meta.totalPages` | "Verify search/filter/pagination" |
| 23 | `E2E-023` | Validation error on invalid input | 400 — `POST /expenses` with `amount: 0` returns field-level error | "Verify error handling" |

### E2E Test Code Structure

```typescript
describe("PRD Reviewer Test Script (E2E)", () => {
  let userToken: string;
  let adminToken: string;
  let lowValueExpenseId: number;
  let highValueExpenseId: number;
  let rejectedExpenseId: number;

  it("E2E-001: Login as User", async () => { ... });
  it("E2E-002: Create expense below ₹5,000", async () => { ... });
  it("E2E-003: Verify expense appears in list", async () => { ... });
  // ... sequential steps
  it("E2E-023: Validation error on invalid input", async () => { ... });
});
```

---

## Appendix A: Test ID Index

| Prefix | Category | Count |
|---|---|---|
| `AUTH` | Authentication | 15 |
| `RBAC` | Authorization & RBAC | 16 |
| `USR` | User Management | 6 |
| `EXP` | Expense CRUD | 22 |
| `VAL` | Validation | 13 |
| `WF` | Workflow Engine | 13 |
| `THRESH` | Threshold Edge Cases | 5 |
| `CONC` / `WF-006/7` | Concurrency | 4 |
| `AUDIT` | Audit History | 10 |
| `DASH` | Dashboard | 7 |
| `SSE` | Real-Time Events | 7 |
| `ERR` | Error Handling | 7 |
| `QUERY` | Search/Filter/Sort/Pagination | 18 |
| `E2E` | PRD Reviewer Script | 23 |
| | **Total** | **166** |

---

## Appendix B: Business Rule Coverage Matrix

Every business rule from [BUSINESS_RULES.md](./BUSINESS_RULES.md) mapped to the test(s) that verify it:

| Business Rule | Test ID(s) |
|---|---|
| `AUTH-1` | AUTH-001, AUTH-004, AUTH-005, AUTH-006 |
| `AUTH-2` | AUTH-002, AUTH-003, ERR-007 |
| `AUTH-3` | AUTH-008 |
| `AUTH-4` | AUTH-001, AUTH-015 |
| `AUTH-7` | AUTH-011, AUTH-012 |
| `AUTH-8` | AUTH-010, AUTH-013 |
| `AUTH-9` | AUTH-009 |
| `AUTH-10` | AUTH-009, AUTH-014, USR-001 |
| `AUTHZ-4` | RBAC-004, RBAC-005, E2E-016, E2E-017 |
| `AUTHZ-5` | RBAC-001, RBAC-002, RBAC-003 |
| `AUTHZ-6` | RBAC-013 |
| `AUTHZ-7` | RBAC-014 |
| `EXP-CREATE-1` | EXP-001, EXP-007 |
| `EXP-CREATE-2` | EXP-001 |
| `EXP-CREATE-4` | EXP-008 |
| `EXP-EDIT-1` | EXP-016, EXP-017 |
| `EXP-EDIT-2` | RBAC-007 |
| `EXP-EDIT-4` | EXP-018 |
| `EXP-DEL-1` | EXP-021, EXP-022 |
| `EXP-DEL-2` | RBAC-008 |
| `CRUD-C-2` | EXP-004, EXP-005 |
| `CRUD-C-3` | EXP-007 |
| `CRUD-R-1` | RBAC-015 |
| `CRUD-R-2` | RBAC-016 |
| `CRUD-R-3` | QUERY-001, QUERY-002, QUERY-003 |
| `CRUD-R-4` | QUERY-005 |
| `CRUD-R-5` | QUERY-006 |
| `CRUD-R-6` | QUERY-010, QUERY-011, QUERY-012, QUERY-013 |
| `CRUD-R-7` | QUERY-014, QUERY-015, QUERY-016, QUERY-017 |
| `CRUD-R-8` | EXP-012, QUERY-018 |
| `CRUD-R-11` | EXP-011 |
| `CRUD-U-1` | EXP-016, EXP-017 |
| `CRUD-U-4` | EXP-014, EXP-015 |
| `CRUD-D-1` | EXP-021, EXP-022 |
| `OWN-2` | RBAC-006, RBAC-009, RBAC-010, RBAC-015 |
| `OWN-3` | RBAC-011, RBAC-016, AUDIT-010 |
| `AUTO-2` | WF-001, WF-002, THRESH-001 through THRESH-005 |
| `AUTO-4` | WF-001 |
| `AUTO-5` | WF-001a, WF-001b |
| `AUTO-6` | WF-001 |
| `AUTO-7` | AUDIT-006 |
| `APPR-1` | WF-003, RBAC-004 |
| `APPR-2` | WF-010, WF-011 |
| `APPR-4` | WF-003 |
| `APPR-5` | WF-003a |
| `APPR-6` | WF-003b |
| `REJ-2` | WF-012, WF-013 |
| `REJ-3` | WF-004, VAL-008, VAL-009 |
| `REJ-5` | WF-005 |
| `REJ-7` | WF-005a, AUDIT-005 |
| `REJ-8` | WF-005b, WF-005c |
| `WF-TRANS-1` | WF-008, WF-009, WF-010, WF-011, WF-012, WF-013 |
| `TXN-4` | WF-006a |
| `TXN-5` | WF-006 |
| `HIST-1` | AUDIT-001, WF-001a |
| `HIST-5` | AUDIT-005 |
| `HIST-6` | AUDIT-002 |
| `HIST-7` | AUDIT-004 |
| `HIST-8` | AUDIT-003 |
| `HIST-SYS-2` | AUDIT-006 |
| `DASH-1` | DASH-004, DASH-005 |
| `DASH-2` | DASH-001 |
| `DASH-3` | DASH-002 |
| `DASH-5` | DASH-003, DASH-006 |
| `SSE-1` | SSE-001, SSE-003, SSE-004 |
| `SSE-3` | SSE-002 |
| `SSE-4` | SSE-001 |
| `SSE-5` | SSE-006, SSE-007 |
| `CUR-3` | EXP-002, EXP-003 |
| `VAL-1` | VAL-001 through VAL-013 |
| `VAL-3` | VAL-007 |
| `ERR-2` | AUTH-002, AUTH-003, ERR-007 |
| `ERR-5` | ERR-006 |
