# Backend Business Rules Document

**Expense Management & Approval Platform — Authoritative Business Logic**

Document purpose: Define every business rule, constraint, and behavioral decision that the backend must enforce. This is the **single source of truth** for how the application behaves. The service layer implements these rules; the frontend reflects them but never enforces them independently. Derived from the [Product Requirements Document](./PRD.md) and aligned with the [Technical Design](./TECHNICAL_DESIGN.md) and [Database Design](./DATABASE_DESIGN.md).

> **Implementation principle:** Every rule in this document is enforced **server-side**. The frontend may mirror rules for UX (e.g., disabling buttons), but the backend must reject any request that violates a rule regardless of how the request was constructed.

---

## Table of Contents

1. [Business Decisions Summary](#1-business-decisions-summary)
2. [Expense Lifecycle Rules](#2-expense-lifecycle-rules)
3. [Workflow State Machine](#3-workflow-state-machine)
4. [Auto-Approval Rules](#4-auto-approval-rules)
5. [Manual Approval Rules](#5-manual-approval-rules)
6. [Rejection Rules](#6-rejection-rules)
7. [Expense CRUD Rules](#7-expense-crud-rules)
8. [Ownership & Visibility Rules](#8-ownership--visibility-rules)
9. [Authentication Rules](#9-authentication-rules)
10. [Authorization Rules](#10-authorization-rules)
11. [Workflow History Rules](#11-workflow-history-rules)
12. [Dashboard & Statistics Rules](#12-dashboard--statistics-rules)
13. [Validation Rules](#13-validation-rules)
14. [Real-Time Event Rules](#14-real-time-event-rules)
15. [Currency & Amount Rules](#15-currency--amount-rules)
16. [User Management Rules](#16-user-management-rules)
17. [Error Response Rules](#17-error-response-rules)
18. [Concurrency & Transaction Rules](#18-concurrency--transaction-rules)

---

## 1. Business Decisions Summary

| # | Rule | Decision | HTTP Error on Violation |
|---|---|---|---|
| 1 | Initial expense status | `DRAFT` | — |
| 2 | Automatic approval threshold | Below ₹5,000 (strictly less than) | — |
| 3 | Manual approval threshold | ₹5,000 and above (greater than or equal to) | — |
| 4 | Expense editing | Allowed only in `DRAFT` status | 409 Conflict |
| 5 | Expense deletion | Allowed only in `DRAFT` status | 409 Conflict |
| 6 | Approval permission | `ADMIN` role only | 403 Forbidden |
| 7 | Rejection permission | `ADMIN` role only | 403 Forbidden |
| 8 | Rejection comment | Mandatory — cannot reject without a comment | 400 Bad Request |
| 9 | Rejected expense resubmission | **Not allowed** in MVP — rejected is a terminal state | 409 Conflict |
| 10 | Expense ownership | Derived from the authenticated user (`req.user.id`). The create form therefore has **no employee field**: an expense is always raised by and for the logged-in user, which prevents users from filing expenses in someone else's name | — |
| 11 | Admin self-approval | **Not allowed** — admin cannot approve their own expense. The seed includes two admins (`admin@example.com`, `finance.admin@example.com`) so an admin's own expense can be approved by the other | 403 Forbidden |
| 12 | Currency | INR (₹) — single currency, no conversion | — |
| 13 | Invalid status transitions | Rejected with HTTP 409 and descriptive message | 409 Conflict |
| 14 | Workflow history | Every status transition creates an immutable history record | — |
| 15 | Status + history persistence | Written in a **single database transaction** | — |
| 16 | Automated transition actor | Recorded as the **system admin** user (the earliest-created admin) with an explicit action name | — |
| 17 | `FAILED` status | **Reserved.** The state and the `PROCESSING → FAILED` transition exist in the schema and state machine, but in this MVP processing is a synchronous, in-transaction step with no external dependency, so nothing currently fails into it. A database error rolls the whole submit back and the expense stays `DRAFT` | — |

---

## 2. Expense Lifecycle Rules

### 2.1 Creation

| Rule ID | Rule | Detail |
|---|---|---|
| `EXP-CREATE-1` | New expenses start as `DRAFT` | The `status` field is always set to `DRAFT` server-side, regardless of any value sent by the client |
| `EXP-CREATE-2` | `employee_id` is derived from the authenticated user | For users with role `USER`, `employee_id` is always set to `req.user.id`. The client cannot specify a different owner |
| `EXP-CREATE-3` | `created_by` is derived from the authenticated user | Always set to `req.user.id` — this is the person who physically created the record |
| `EXP-CREATE-4` | A `CREATED` history entry is inserted | On creation, an `expense_history` row is written: `from_status = NULL`, `to_status = DRAFT`, `action = CREATED`, `performed_by = req.user.id` |
| `EXP-CREATE-5` | Creation and initial history are atomic | Both writes happen inside a single `$transaction` |

### 2.2 Editing

| Rule ID | Rule | Detail |
|---|---|---|
| `EXP-EDIT-1` | Only `DRAFT` expenses can be edited | If `expense.status !== DRAFT`, return **409 Conflict** |
| `EXP-EDIT-2` | Only the owner can edit | If `req.user.role === USER` and `expense.employee_id !== req.user.id`, return **403 Forbidden** |
| `EXP-EDIT-3` | Admins can edit any `DRAFT` expense | Admin role bypasses the ownership check but not the status check |
| `EXP-EDIT-4` | Status cannot be changed via edit | The `status` field is ignored/stripped from PATCH payloads. Status changes only happen through workflow endpoints |
| `EXP-EDIT-5` | No history entry for field edits | Editing fields (title, amount, etc.) while in `DRAFT` does not create a history record. History is only for status transitions |

### 2.3 Deletion

| Rule ID | Rule | Detail |
|---|---|---|
| `EXP-DEL-1` | Only `DRAFT` expenses can be deleted | If `expense.status !== DRAFT`, return **409 Conflict** |
| `EXP-DEL-2` | Only the owner can delete | If `req.user.role === USER` and `expense.employee_id !== req.user.id`, return **403 Forbidden** |
| `EXP-DEL-3` | Admins can delete any `DRAFT` expense | Admin role bypasses the ownership check but not the status check |
| `EXP-DEL-4` | History is cascade-deleted | The `expense_history` FK has `ON DELETE CASCADE`, so deleting a draft expense removes its `CREATED` history entry automatically |

---

## 3. Workflow State Machine

### 3.1 Status Enum

```
DRAFT → SUBMITTED → PROCESSING ─┬─→ APPROVAL_REQUIRED ─┬─→ APPROVED → COMPLETED
                                 │                       └─→ REJECTED (terminal)
                                 ├─→ APPROVED → COMPLETED
                                 └─→ FAILED (terminal)
```

### 3.2 Transition Matrix

| From Status | Allowed To Status(es) | Trigger | Actor |
|---|---|---|---|
| `DRAFT` | `SUBMITTED` | User calls `POST /expenses/:id/submit` | Expense owner (USER) |
| `SUBMITTED` | `PROCESSING` | Automatic — triggered immediately after submit | System |
| `PROCESSING` | `APPROVED` | Automatic — amount < ₹5,000 | System |
| `PROCESSING` | `APPROVAL_REQUIRED` | Automatic — amount ≥ ₹5,000 | System |
| `PROCESSING` | `FAILED` | System error during processing | System |
| `APPROVAL_REQUIRED` | `APPROVED` | Admin calls `POST /expenses/:id/approve` | ADMIN |
| `APPROVAL_REQUIRED` | `REJECTED` | Admin calls `POST /expenses/:id/reject` | ADMIN |
| `APPROVED` | `COMPLETED` | Automatic — triggered immediately after approval | System |
| `REJECTED` | *(none)* | **Terminal state in MVP** — no transitions out | — |
| `COMPLETED` | *(none)* | **Terminal state** — no transitions out | — |
| `FAILED` | *(none)* | **Terminal state** — no transitions out | — |

### 3.3 Transition Validation

| Rule ID | Rule | Detail |
|---|---|---|
| `WF-TRANS-1` | Only transitions listed in the matrix are valid | Any unlisted transition returns **409 Conflict**: `"Cannot transition from {from} to {to}"` |
| `WF-TRANS-2` | The state machine is the backend's responsibility | The frontend cannot dictate or override status. It reads the authoritative status from API responses |
| `WF-TRANS-3` | Transitions are idempotent-safe | If a request attempts a transition and the expense is already in the target status (e.g., double-submit), return **409 Conflict** — not a silent success |

### 3.4 Terminal States

| Status | Terminal? | Meaning |
|---|---|---|
| `REJECTED` | **Yes** | Admin rejected the expense. In MVP, this is permanent. The user must create a new expense |
| `COMPLETED` | **Yes** | Expense fully processed and closed |
| `FAILED` | **Yes** | Processing error; requires manual investigation outside the system. Reserved — not produced by the MVP (see rule 17) |

### 3.5 MVP Decision: No Resubmission of Rejected Expenses

The PRD states: *"A rejected request may be returned to Draft only if the candidate explicitly documents and implements that business rule."*

**Decision:** Rejected expense resubmission is **not implemented** in the MVP.

**Rationale:**
- Simplifies the state machine — `REJECTED` is a clean terminal state.
- Avoids complexity around whether edited-after-rejection expenses should retain or discard their history.
- Users who need to resubmit can create a new expense. The rejected expense and its history remain as an audit record.

If this feature is added post-MVP, the transition `REJECTED → DRAFT` would be added with action `RESUBMITTED`, and the expense would need to go through the full workflow again.

---

## 4. Auto-Approval Rules

### 4.1 Threshold

| Rule ID | Rule | Detail |
|---|---|---|
| `AUTO-1` | Threshold value is ₹5,000 | Configurable via `AUTO_APPROVE_THRESHOLD` environment variable (default: `5000`) |
| `AUTO-2` | Strictly less than triggers auto-approval | `amount < 5000` → auto-approve. `amount >= 5000` → manual approval required |
| `AUTO-3` | Comparison uses the expense `amount` at time of submission | The amount cannot be changed after submission (expense is no longer in `DRAFT`), so there is no race condition |

### 4.2 Auto-Approval Chain

When a user submits an expense with `amount < ₹5,000`, the system executes the following transitions **atomically in a single transaction**:

```
Step 1: DRAFT       → SUBMITTED        (action: SUBMITTED,       actor: user)
Step 2: SUBMITTED   → PROCESSING       (action: PROCESSING,      actor: system)
Step 3: PROCESSING  → APPROVED         (action: AUTO_APPROVED,   actor: system)
Step 4: APPROVED    → COMPLETED        (action: COMPLETED,       actor: system)
```

| Rule ID | Rule | Detail |
|---|---|---|
| `AUTO-4` | All four transitions happen in one request | The user calls `POST /expenses/:id/submit` once; the backend chains all steps |
| `AUTO-5` | All four history entries are written | Each intermediate transition gets its own `expense_history` row with the correct `from_status`, `to_status`, and `action` |
| `AUTO-6` | The final status returned is `COMPLETED` | The API response shows the expense as `COMPLETED` |
| `AUTO-7` | System transitions use identifiable actor | Automated steps record `performed_by` as the system admin user. The `action` field (`AUTO_APPROVED`, `PROCESSING`, `COMPLETED`) distinguishes automated from manual actions |
| `AUTO-8` | A single SSE event is emitted | After the transaction commits, one SSE event is published with `fromStatus: DRAFT`, `toStatus: COMPLETED` to avoid client event flooding |

### 4.3 Threshold Edge Cases

| Amount | Behavior |
|---|---|
| ₹0.01 | Auto-approved (below threshold) |
| ₹4,999.99 | Auto-approved (below threshold) |
| ₹5,000.00 | **Manual approval required** (at threshold) |
| ₹5,000.01 | Manual approval required (above threshold) |
| ₹99,999.99 | Manual approval required (above threshold) |

---

## 5. Manual Approval Rules

### 5.1 Approval Chain

When a user submits an expense with `amount >= ₹5,000`, the system executes:

```
Step 1: DRAFT       → SUBMITTED            (action: SUBMITTED,          actor: user)
Step 2: SUBMITTED   → PROCESSING           (action: PROCESSING,         actor: system)
Step 3: PROCESSING  → APPROVAL_REQUIRED    (action: APPROVAL_REQUESTED, actor: system)
--- Expense waits for admin action ---
Step 4: APPROVAL_REQUIRED → APPROVED       (action: APPROVED,           actor: admin)
Step 5: APPROVED    → COMPLETED            (action: COMPLETED,          actor: system)
```

Steps 1–3 happen atomically in the submit request. Steps 4–5 happen atomically in the approve request.

### 5.2 Approval Rules

| Rule ID | Rule | Detail |
|---|---|---|
| `APPR-1` | Only `ADMIN` role can approve | Route-level `authorize(Role.ADMIN)` middleware + service-level check. `USER` calling approve → **403 Forbidden** |
| `APPR-2` | Only `APPROVAL_REQUIRED` expenses can be approved | If `expense.status !== APPROVAL_REQUIRED`, return **409 Conflict** |
| `APPR-3` | Admin cannot approve their own expense | If `expense.employee_id === req.user.id`, return **403 Forbidden**: `"Cannot approve your own expense"` |
| `APPR-4` | Approval transitions to `APPROVED` then immediately to `COMPLETED` | Both transitions happen atomically in one transaction |
| `APPR-5` | Two history entries are created | One for `APPROVAL_REQUIRED → APPROVED` (actor: admin) and one for `APPROVED → COMPLETED` (actor: system) |
| `APPR-6` | Approval comment is optional | Admins may include a comment but it is not required |
| `APPR-7` | SSE event is emitted after commit | One event with the final status change |

### 5.3 Approval Queue

| Rule ID | Rule | Detail |
|---|---|---|
| `APPR-Q-1` | The admin approval queue is a filtered expense list | `GET /api/expenses?status=APPROVAL_REQUIRED` — no separate endpoint needed |
| `APPR-Q-2` | The queue shows all pending expenses | Admins see expenses from **all users**, not just their own |
| `APPR-Q-3` | Queue is sorted by `created_at ASC` by default | Oldest pending expenses appear first (FIFO) |

---

## 6. Rejection Rules

| Rule ID | Rule | Detail |
|---|---|---|
| `REJ-1` | Only `ADMIN` role can reject | Route-level `authorize(Role.ADMIN)` middleware + service-level check. `USER` calling reject → **403 Forbidden** |
| `REJ-2` | Only `APPROVAL_REQUIRED` expenses can be rejected | If `expense.status !== APPROVAL_REQUIRED`, return **409 Conflict** |
| `REJ-3` | Rejection comment is **mandatory** | If `comments` is missing or empty, return **400 Bad Request**: `"Rejection comment is required"`. Enforced by Zod validation |
| `REJ-4` | Admin cannot reject their own expense | If `expense.employee_id === req.user.id`, return **403 Forbidden**: `"Cannot reject your own expense"` |
| `REJ-5` | Rejection transitions to `REJECTED` (terminal) | A single transition: `APPROVAL_REQUIRED → REJECTED` |
| `REJ-6` | One history entry is created | `from_status = APPROVAL_REQUIRED`, `to_status = REJECTED`, `action = REJECTED`, with the mandatory comment |
| `REJ-7` | The comment is preserved in history | `expense_history.comments` stores the admin's rejection reason. This is displayed in the expense detail / workflow timeline |
| `REJ-8` | `REJECTED` is terminal in MVP | No further transitions are allowed. The user must create a new expense if they wish to resubmit |
| `REJ-9` | SSE event is emitted after commit | Notifies connected clients of the rejection |

---

## 7. Expense CRUD Rules

### 7.1 Create

| Rule ID | Rule | Endpoint | Detail |
|---|---|---|---|
| `CRUD-C-1` | Any authenticated user can create | `POST /api/expenses` | Both `USER` and `ADMIN` roles |
| `CRUD-C-2` | All required fields must be present | — | `title`, `department`, `category`, `amount`, `expense_date`, `priority` |
| `CRUD-C-3` | `status` is always forced to `DRAFT` | — | Client-provided `status` is ignored |
| `CRUD-C-4` | `employee_id` and `created_by` are set from `req.user.id` | — | Never trust client-provided IDs |
| `CRUD-C-5` | Returns 201 Created on success | — | With the full expense object in response |

### 7.2 Read (List)

| Rule ID | Rule | Endpoint | Detail |
|---|---|---|---|
| `CRUD-R-1` | `USER` sees only their own expenses | `GET /api/expenses` | Query is filtered by `employee_id = req.user.id` |
| `CRUD-R-2` | `ADMIN` sees all expenses | `GET /api/expenses` | No ownership filter applied |
| `CRUD-R-3` | Supports search | — | Searches across `title` and `description` fields (case-insensitive `ILIKE`) |
| `CRUD-R-4` | Supports status filter | — | `?status=DRAFT` filters by exact status match |
| `CRUD-R-5` | Supports department filter | — | `?department=Sales` filters by exact department match |
| `CRUD-R-6` | Supports sorting | — | `?sortBy=amount&sortOrder=desc`. Allowed sort fields: `created_at`, `amount`, `title`, `status` |
| `CRUD-R-7` | Supports pagination | — | `?page=1&pageSize=10`. Default page size: 10. Maximum page size: 100 |
| `CRUD-R-8` | Returns pagination meta | — | `{ page, pageSize, totalCount, totalPages }` |

### 7.3 Read (Single)

| Rule ID | Rule | Endpoint | Detail |
|---|---|---|---|
| `CRUD-R-9` | `USER` can only view their own expense | `GET /api/expenses/:id` | If `expense.employee_id !== req.user.id`, return **403 Forbidden** |
| `CRUD-R-10` | `ADMIN` can view any expense | `GET /api/expenses/:id` | No ownership restriction |
| `CRUD-R-11` | Non-existent expense returns 404 | — | `"Expense not found"` |

### 7.4 Update

| Rule ID | Rule | Endpoint | Detail |
|---|---|---|---|
| `CRUD-U-1` | Only `DRAFT` expenses can be updated | `PATCH /api/expenses/:id` | Non-DRAFT → **409 Conflict** |
| `CRUD-U-2` | Ownership enforced for `USER` | — | Same as `EXP-EDIT-2` |
| `CRUD-U-3` | Cannot change `status`, `employee_id`, `created_by` | — | These fields are stripped from the payload |
| `CRUD-U-4` | Partial updates are supported | — | Only provided fields are updated; others remain unchanged |
| `CRUD-U-5` | Returns 200 OK with updated expense | — | — |

### 7.5 Delete

| Rule ID | Rule | Endpoint | Detail |
|---|---|---|---|
| `CRUD-D-1` | Only `DRAFT` expenses can be deleted | `DELETE /api/expenses/:id` | Non-DRAFT → **409 Conflict** |
| `CRUD-D-2` | Ownership enforced for `USER` | — | Same as `EXP-DEL-2` |
| `CRUD-D-3` | Returns 200 OK with confirmation | — | `{ success: true, data: { message: "Expense deleted" } }` |
| `CRUD-D-4` | History is cascade-deleted | — | Automatic via FK constraint |

---

## 8. Ownership & Visibility Rules

| Rule ID | Rule | Detail |
|---|---|---|
| `OWN-1` | Expense ownership is immutable | `employee_id` is set at creation and cannot be changed |
| `OWN-2` | `USER` can only access their own data | Applies to: list, get, edit, delete, submit, view history |
| `OWN-3` | `ADMIN` can access all data | Admins see all expenses, all users, all history |
| `OWN-4` | Ownership is checked in the service layer | Not in middleware — because it requires a database lookup to fetch the expense first |
| `OWN-5` | Ownership check runs after existence check | Sequence: fetch expense → 404 if not found → check ownership → 403 if not owner |

### 8.1 Visibility Matrix

| Resource | USER sees | ADMIN sees |
|---|---|---|
| Expense list | Own expenses only | All expenses |
| Expense detail | Own expense only | Any expense |
| Expense history | Own expense's history only | Any expense's history |
| User list | ❌ Not accessible | All users |
| User detail | ❌ Not accessible (except via `/auth/me`) | Any user |
| Dashboard stats | Own stats | Aggregate stats across all users |

---

## 9. Authentication Rules

| Rule ID | Rule | Detail |
|---|---|---|
| `AUTH-1` | Login requires email and password | Both fields are mandatory |
| `AUTH-2` | Invalid credentials return 401 | Generic message: `"Invalid email or password"` — do not reveal whether the email exists |
| `AUTH-3` | Inactive users cannot log in | If `user.status === INACTIVE`, return **401**: `"Account is inactive"` |
| `AUTH-4` | Successful login returns a JWT | Token contains `sub` (user ID), `role`, `iat`, `exp` |
| `AUTH-5` | Token expires after 24 hours | Configurable via `JWT_EXPIRES_IN` environment variable |
| `AUTH-6` | All endpoints except `/api/auth/login` require authentication | The `authenticate` middleware runs on every other route |
| `AUTH-7` | Expired tokens return 401 | `"Invalid or expired token"` |
| `AUTH-8` | Malformed/missing tokens return 401 | `"Missing or malformed authorization header"` |
| `AUTH-9` | `GET /api/auth/me` returns the current user profile | Excludes `password_hash` from the response |
| `AUTH-10` | Password hashes are never exposed | `password_hash` is excluded from every API response via Prisma `select`/`omit` |

---

## 10. Authorization Rules

### 10.1 Role-Based Access Control

| Rule ID | Rule | Detail |
|---|---|---|
| `AUTHZ-1` | Two roles: `USER` and `ADMIN` | No other roles exist in MVP |
| `AUTHZ-2` | Authorization is enforced server-side | Frontend route guards are UX convenience only — the backend is the authority |
| `AUTHZ-3` | `ADMIN` inherits all `USER` capabilities | An admin can create, view, edit, delete, and submit expenses |
| `AUTHZ-4` | Approve/reject is `ADMIN`-exclusive | `USER` calling approve/reject → **403 Forbidden** |
| `AUTHZ-5` | User management is `ADMIN`-exclusive | `GET /api/users`, `GET /api/users/:id`, `PATCH /api/users/:id` → `ADMIN` only |

### 10.2 Self-Action Prevention

| Rule ID | Rule | Detail |
|---|---|---|
| `AUTHZ-6` | Admin cannot approve their own expense | Prevents conflicts of interest. `expense.employee_id === req.user.id` → **403 Forbidden** |
| `AUTHZ-7` | Admin cannot reject their own expense | Same rationale as `AUTHZ-6` |

### 10.3 Authorization Enforcement Points

| Check | Layer | Mechanism |
|---|---|---|
| Role check (ADMIN-only routes) | Middleware | `authorize(Role.ADMIN)` on the route |
| Ownership check (USER's own expense) | Service | `if (user.role !== ADMIN && expense.employee_id !== user.id)` |
| Self-approval/rejection prevention | Service | `if (expense.employee_id === req.user.id)` |
| User status check (INACTIVE) | Service (Auth) | Checked during login and token verification |

---

## 11. Workflow History Rules

| Rule ID | Rule | Detail |
|---|---|---|
| `HIST-1` | Every status transition creates exactly one history row | No transition happens without a corresponding `expense_history` entry |
| `HIST-2` | History is immutable | Application code must never `UPDATE` or `DELETE` history rows. The table is append-only |
| `HIST-3` | History records include the actor | `performed_by` identifies who caused the transition — a user ID for manual actions, the system admin user ID for automated actions |
| `HIST-4` | History records include timestamps | `created_at` is set by the database (`DEFAULT now()`) at insert time |
| `HIST-5` | History records include comments where applicable | Mandatory for rejections (`REJ-3`), optional for approvals |
| `HIST-6` | History is ordered chronologically | `GET /api/expenses/:id/history` returns entries ordered by `created_at ASC` (oldest first) |
| `HIST-7` | History is returned as an array | Each entry includes: `id`, `from_status`, `to_status`, `action`, `comments`, `performed_by` (with user name), `created_at` |
| `HIST-8` | The initial `CREATED` entry has `from_status = NULL` | Signals this is the first event in the expense's lifecycle |

### 11.1 History Actions Reference

| Action | Trigger | Actor | Comment |
|---|---|---|---|
| `CREATED` | Expense created | User who created it | None |
| `SUBMITTED` | User submitted the expense | Expense owner | None |
| `PROCESSING` | System starts processing | System | None |
| `AUTO_APPROVED` | Amount < threshold; auto-approved | System | `"Amount below auto-approval threshold"` |
| `APPROVAL_REQUESTED` | Amount ≥ threshold; needs admin | System | `"Amount requires admin approval"` |
| `APPROVED` | Admin approved | Admin who approved | Optional admin comment |
| `REJECTED` | Admin rejected | Admin who rejected | **Mandatory** rejection reason |
| `COMPLETED` | Processing finished | System | None |
| `FAILED` | Processing error | System | Error description |

### 11.2 System Actor

| Rule ID | Rule | Detail |
|---|---|---|
| `HIST-SYS-1` | Automated transitions use the admin user as `performed_by` | The seeded admin user acts as the system actor |
| `HIST-SYS-2` | Automated transitions are distinguished by `action` name | Actions like `AUTO_APPROVED`, `PROCESSING`, `COMPLETED` are clearly system-initiated. The `action` field — not `performed_by` — is the definitive indicator of whether a transition was manual or automated |
| `HIST-SYS-3` | The system actor is never hardcoded as an ID | Use the admin user from the database or a designated system user. Never hardcode `performed_by = 1` |

---

## 12. Dashboard & Statistics Rules

| Rule ID | Rule | Detail |
|---|---|---|
| `DASH-1` | Dashboard data comes from the backend | The frontend must not compute statistics from cached data. All values are API-driven |
| `DASH-2` | `USER` sees their own statistics | Total amount, count by status — scoped to `employee_id = req.user.id` |
| `DASH-3` | `ADMIN` sees aggregate statistics | Total amount, count by status — across all expenses |
| `DASH-4` | Statistics reflect real-time data | Each API call queries the database; no caching layer in MVP |
| `DASH-5` | Status counts include all statuses | Even statuses with zero expenses are returned (count: 0) so the frontend can render consistent charts |

### 12.1 Dashboard Response Shape

```json
{
  "success": true,
  "data": {
    "totalExpenses": 42,
    "totalAmount": 125000.00,
    "byStatus": {
      "DRAFT": 5,
      "SUBMITTED": 3,
      "PROCESSING": 0,
      "APPROVAL_REQUIRED": 8,
      "APPROVED": 2,
      "REJECTED": 4,
      "COMPLETED": 20,
      "FAILED": 0
    }
  }
}
```

---

## 13. Validation Rules

### 13.1 Expense Field Validation

| Field | Type | Required | Constraints | Error on Failure |
|---|---|---|---|---|
| `title` | String | Yes | 1–255 characters | 400: `"Title is required"` / `"Title must not exceed 255 characters"` |
| `department` | String | Yes | 1–100 characters | 400: `"Department is required"` |
| `category` | String | Yes | 1–100 characters | 400: `"Category is required"` |
| `amount` | Number | Yes | Must be > 0 | 400: `"Amount must be greater than zero"` |
| `expense_date` | String (ISO date) | Yes | Valid date format | 400: `"Must be a valid date"` |
| `description` | String | No | No max length (TEXT) | — |
| `priority` | Enum | Yes | One of: `LOW`, `MEDIUM`, `HIGH` | 400: `"Invalid priority value"` |

### 13.2 Auth Field Validation

| Field | Type | Required | Constraints | Error on Failure |
|---|---|---|---|---|
| `email` | String | Yes | Valid email format | 400: `"Invalid email format"` |
| `password` | String | Yes | Non-empty | 400: `"Password is required"` |

### 13.3 Rejection Validation

| Field | Type | Required | Constraints | Error on Failure |
|---|---|---|---|---|
| `comments` | String | Yes | Non-empty (min 1 character) | 400: `"Rejection comment is required"` |

### 13.4 Query Parameter Validation

| Parameter | Type | Default | Constraints |
|---|---|---|---|
| `page` | Integer | 1 | Must be ≥ 1 |
| `pageSize` | Integer | 10 | Must be 1–100 |
| `search` | String | — | Optional; free text |
| `status` | String | — | Optional; must be a valid `ExpenseStatus` value |
| `department` | String | — | Optional; free text |
| `sortBy` | String | `created_at` | Must be one of: `created_at`, `amount`, `title`, `status` |
| `sortOrder` | String | `desc` | Must be `asc` or `desc` |

### 13.5 Validation Enforcement

| Rule ID | Rule | Detail |
|---|---|---|
| `VAL-1` | Validation happens before controller logic | Zod middleware runs before the controller method is called |
| `VAL-2` | Invalid input never reaches the service layer | The middleware short-circuits with 400 |
| `VAL-3` | All validation errors include field-level detail | Error response includes an array of `{ field, message }` objects |
| `VAL-4` | Zod schemas are the single source of truth | TypeScript types are inferred from schemas — no manual duplication |

---

## 14. Real-Time Event Rules

| Rule ID | Rule | Detail |
|---|---|---|
| `SSE-1` | An SSE event is emitted after every workflow transition | Only after the database transaction commits successfully |
| `SSE-2` | Events are broadcast to all connected clients | No per-user filtering in MVP — the client filters relevant events |
| `SSE-3` | Auto-approval chains emit a single event | For a low-value expense that goes `DRAFT → COMPLETED`, one event is emitted with the final state to avoid flooding |
| `SSE-4` | The event includes expense ID, from/to status, actor, and timestamp | Enough information for the client to decide whether to refetch |
| `SSE-5` | SSE connections require authentication | The `authenticate` middleware runs on the SSE endpoint |
| `SSE-6` | Heartbeats are sent every 30 seconds | Prevents proxy/load-balancer timeouts and allows clients to detect dropped connections |
| `SSE-7` | Client disconnections are cleaned up | The `close` event on the request removes the listener from the event emitter |

### 14.1 SSE Event Payload

```json
{
  "expenseId": 42,
  "fromStatus": "APPROVAL_REQUIRED",
  "toStatus": "COMPLETED",
  "performedBy": 3,
  "timestamp": "2026-11-29T18:30:00.000Z"
}
```

---

## 15. Currency & Amount Rules

| Rule ID | Rule | Detail |
|---|---|---|
| `CUR-1` | All amounts are in Indian Rupees (INR / ₹) | No currency field exists; single-currency system |
| `CUR-2` | Amounts are stored as `DECIMAL(12,2)` | Exact precision; no floating-point rounding |
| `CUR-3` | Amount must be greater than zero | Enforced by Zod validation and a database `CHECK` constraint |
| `CUR-4` | Maximum amount is ₹9,999,999,999.99 | Bounded by `DECIMAL(12,2)` column size |
| `CUR-5` | Amount comparison for threshold uses strict less-than | `amount < 5000` for auto-approve; `amount >= 5000` for manual |
| `CUR-6` | No currency conversion | Out of scope per PRD |

---

## 16. User Management Rules

| Rule ID | Rule | Detail |
|---|---|---|
| `USR-1` | Only `ADMIN` can list users | `GET /api/users` → `ADMIN` only; `USER` → **403 Forbidden** |
| `USR-2` | Only `ADMIN` can view user details | `GET /api/users/:id` → `ADMIN` only |
| `USR-3` | Only `ADMIN` can update users | `PATCH /api/users/:id` → `ADMIN` only |
| `USR-4` | Users are never hard-deleted | Use `UserStatus.INACTIVE` instead. FK constraints with `ON DELETE RESTRICT` prevent deletion of users who own expenses or history entries |
| `USR-5` | Email must be unique | Enforced by database unique constraint. Duplicate email → **409 Conflict** |
| `USR-6` | Password hash is never returned | Excluded from all API responses |
| `USR-7` | User creation is seeded only in MVP | No `POST /api/users` endpoint. Users are created via the seed script |
| `USR-8` | Admin can deactivate users | `PATCH /api/users/:id` with `{ status: "INACTIVE" }`. Inactive users cannot log in (`AUTH-3`) |

---

## 17. Error Response Rules

### 17.1 HTTP Status Code Usage

| Status | Meaning | When Used |
|---|---|---|
| `200` | OK | Successful read, update, or delete |
| `201` | Created | Successful resource creation |
| `400` | Bad Request | Validation failure, missing required fields, malformed input |
| `401` | Unauthorized | Missing/invalid/expired JWT, invalid credentials |
| `403` | Forbidden | Authenticated but lacks permission (wrong role, not owner, self-approval) |
| `404` | Not Found | Resource does not exist |
| `409` | Conflict | Invalid status transition, editing/deleting non-DRAFT expense |
| `500` | Internal Server Error | Unexpected server error |

### 17.2 Error Response Envelope

```json
{
  "success": false,
  "error": {
    "code": "CONFLICT",
    "message": "Cannot transition from COMPLETED to SUBMITTED",
    "details": null
  }
}
```

### 17.3 Error Message Principles

| Rule ID | Rule | Detail |
|---|---|---|
| `ERR-1` | Error messages are user-facing | Write clear, actionable messages |
| `ERR-2` | Auth errors are deliberately vague | `"Invalid email or password"` — do not reveal whether the email exists |
| `ERR-3` | Validation errors include all failing fields | Not just the first failure — return the complete list |
| `ERR-4` | Internal errors hide implementation details | Never expose stack traces, SQL errors, or file paths in production |
| `ERR-5` | Error codes are machine-readable constants | `BAD_REQUEST`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `INTERNAL_SERVER_ERROR` |

---

## 18. Concurrency & Transaction Rules

| Rule ID | Rule | Detail |
|---|---|---|
| `TXN-1` | Status update + history insert are always transactional | Prisma `$transaction()` wraps both operations |
| `TXN-2` | Auto-approval chains are a single transaction | All intermediate transitions (up to 4 status changes + 4 history inserts) happen in one transaction |
| `TXN-3` | Transaction isolation is `READ COMMITTED` | PostgreSQL default; sufficient because the state machine validates transitions before writing |
| `TXN-4` | Double-submit is rejected with 409 | If two requests race to submit the same expense, the second one finds the status is no longer `DRAFT` and gets a **409 Conflict** |
| `TXN-5` | Double-approve is rejected with 409 | Same pattern as double-submit — the second request sees the status is no longer `APPROVAL_REQUIRED` |
| `TXN-6` | Read-only operations do not use transactions | Lists, single reads, and history fetches are plain queries |
| `TXN-7` | SSE events are emitted after transaction commit | Never inside the transaction — if the transaction rolls back, no event is published |

---

## Appendix A: Complete Rule Index

For quick lookup, every rule ID in this document:

| Prefix | Section | Rule IDs |
|---|---|---|
| `EXP-CREATE` | Expense creation | 1–5 |
| `EXP-EDIT` | Expense editing | 1–5 |
| `EXP-DEL` | Expense deletion | 1–4 |
| `WF-TRANS` | Workflow transitions | 1–3 |
| `AUTO` | Auto-approval | 1–8 |
| `APPR` | Manual approval | 1–7 |
| `APPR-Q` | Approval queue | 1–3 |
| `REJ` | Rejection | 1–9 |
| `CRUD-C` | CRUD — Create | 1–5 |
| `CRUD-R` | CRUD — Read | 1–11 |
| `CRUD-U` | CRUD — Update | 1–5 |
| `CRUD-D` | CRUD — Delete | 1–4 |
| `OWN` | Ownership | 1–5 |
| `AUTH` | Authentication | 1–10 |
| `AUTHZ` | Authorization | 1–7 |
| `HIST` | Workflow history | 1–8 |
| `HIST-SYS` | System actor | 1–3 |
| `DASH` | Dashboard | 1–5 |
| `VAL` | Validation | 1–4 |
| `SSE` | Real-time events | 1–7 |
| `CUR` | Currency & amounts | 1–6 |
| `USR` | User management | 1–8 |
| `ERR` | Error responses | 1–5 |
| `TXN` | Concurrency & transactions | 1–7 |

---

## Appendix B: Workflow Walk-Through Examples

### B.1 Low-Value Expense (₹2,500) — Full Auto-Approval

```
1. USER creates expense                 → status: DRAFT
   History: [NULL → DRAFT, action: CREATED, actor: user]

2. USER submits expense (₹2,500 < ₹5,000)
   Backend executes in one transaction:
     → DRAFT → SUBMITTED              History: [DRAFT → SUBMITTED, action: SUBMITTED, actor: user]
     → SUBMITTED → PROCESSING          History: [SUBMITTED → PROCESSING, action: PROCESSING, actor: system]
     → PROCESSING → APPROVED           History: [PROCESSING → APPROVED, action: AUTO_APPROVED, actor: system]
     → APPROVED → COMPLETED            History: [APPROVED → COMPLETED, action: COMPLETED, actor: system]

   API returns: status = COMPLETED
   SSE event: { fromStatus: DRAFT, toStatus: COMPLETED }
   Total history entries: 5 (1 from create + 4 from submit)
```

### B.2 High-Value Expense (₹12,500) — Manual Approval

```
1. USER creates expense                 → status: DRAFT
   History: [NULL → DRAFT, action: CREATED, actor: user]

2. USER submits expense (₹12,500 ≥ ₹5,000)
   Backend executes in one transaction:
     → DRAFT → SUBMITTED              History: [DRAFT → SUBMITTED, action: SUBMITTED, actor: user]
     → SUBMITTED → PROCESSING          History: [SUBMITTED → PROCESSING, action: PROCESSING, actor: system]
     → PROCESSING → APPROVAL_REQUIRED  History: [PROCESSING → APPROVAL_REQUIRED, action: APPROVAL_REQUESTED, actor: system]

   API returns: status = APPROVAL_REQUIRED
   SSE event: { fromStatus: DRAFT, toStatus: APPROVAL_REQUIRED }
   Total history entries: 4

3. ADMIN approves the expense
   Backend executes in one transaction:
     → APPROVAL_REQUIRED → APPROVED    History: [APPROVAL_REQUIRED → APPROVED, action: APPROVED, actor: admin]
     → APPROVED → COMPLETED            History: [APPROVED → COMPLETED, action: COMPLETED, actor: system]

   API returns: status = COMPLETED
   SSE event: { fromStatus: APPROVAL_REQUIRED, toStatus: COMPLETED }
   Total history entries: 6
```

### B.3 High-Value Expense (₹8,750) — Rejection

```
1. USER creates expense                 → status: DRAFT
   History: [NULL → DRAFT, action: CREATED, actor: user]

2. USER submits expense (₹8,750 ≥ ₹5,000)
   Backend executes in one transaction:
     → DRAFT → SUBMITTED              History: [DRAFT → SUBMITTED, action: SUBMITTED, actor: user]
     → SUBMITTED → PROCESSING          History: [SUBMITTED → PROCESSING, action: PROCESSING, actor: system]
     → PROCESSING → APPROVAL_REQUIRED  History: [PROCESSING → APPROVAL_REQUIRED, action: APPROVAL_REQUESTED, actor: system]

   API returns: status = APPROVAL_REQUIRED
   Total history entries: 4

3. ADMIN rejects the expense with comment: "Missing receipts"
   Backend executes:
     → APPROVAL_REQUIRED → REJECTED   History: [APPROVAL_REQUIRED → REJECTED, action: REJECTED, actor: admin, comments: "Missing receipts"]

   API returns: status = REJECTED
   SSE event: { fromStatus: APPROVAL_REQUIRED, toStatus: REJECTED }
   Total history entries: 5

4. Expense is in terminal state. No further transitions allowed.
   User must create a new expense if needed.
```

### B.4 Violation Scenarios

| Scenario | Expected Result |
|---|---|
| USER tries to approve an expense | **403 Forbidden** — `"Insufficient permissions"` |
| USER tries to view another user's expense | **403 Forbidden** — `"You can only access your own expenses"` |
| Anyone tries to edit a `SUBMITTED` expense | **409 Conflict** — `"Expense can only be edited in DRAFT status"` |
| Anyone tries to submit an already `SUBMITTED` expense | **409 Conflict** — `"Cannot transition from SUBMITTED to SUBMITTED"` |
| ADMIN tries to approve their own expense | **403 Forbidden** — `"Cannot approve your own expense"` |
| ADMIN tries to reject without a comment | **400 Bad Request** — `"Rejection comment is required"` |
| Anyone tries to delete a `COMPLETED` expense | **409 Conflict** — `"Expense can only be deleted in DRAFT status"` |
| Request with expired JWT | **401 Unauthorized** — `"Invalid or expired token"` |
| Inactive user tries to log in | **401 Unauthorized** — `"Account is inactive"` |
