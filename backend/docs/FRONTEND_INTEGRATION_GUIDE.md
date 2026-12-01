# Frontend Integration Guide

**Expense Management & Approval Platform — React Frontend ↔ Backend API**

This guide tells you everything you need to wire a React + TypeScript frontend to the
running backend. It covers the base URL, auth flow, every endpoint contract with
copy-paste request/response examples, the SSE real-time channel, error handling patterns,
role-based UI rules, and the step-by-step happy path that the reviewer test script follows.

---

## Table of Contents

1. [Quick Start](#1-quick-start)
2. [Base URL & Headers](#2-base-url--headers)
3. [Authentication Flow](#3-authentication-flow)
4. [Token Storage & Axios Setup](#4-token-storage--axios-setup)
5. [Response Envelope](#5-response-envelope)
6. [Error Handling](#6-error-handling)
7. [Endpoints — Auth](#7-endpoints--auth)
8. [Endpoints — Users (Admin)](#8-endpoints--users-admin)
9. [Endpoints — Expenses (CRUD)](#9-endpoints--expenses-crud)
10. [Endpoints — Workflow](#10-endpoints--workflow)
11. [Endpoints — History](#11-endpoints--history)
12. [Endpoints — Dashboard](#12-endpoints--dashboard)
13. [Real-Time Events (SSE)](#13-real-time-events-sse)
14. [Role-Based UI Rules](#14-role-based-ui-rules)
15. [Workflow State Machine](#15-workflow-state-machine)
16. [Reviewer Test Script — End-to-End Flow](#16-reviewer-test-script--end-to-end-flow)
17. [Enum Reference](#17-enum-reference)
18. [TypeScript Type Definitions](#18-typescript-type-definitions)

---

## 1. Quick Start

### Prerequisites

| Service | URL | Notes |
|---------|-----|-------|
| Backend API | `http://localhost:3000` | Express + Node.js |
| Swagger UI | `http://localhost:3000/api/docs` | Interactive API explorer |
| OpenAPI JSON | `http://localhost:3000/api/docs.json` | Machine-readable spec |

### Start the backend

```bash
# Local (requires PostgreSQL running)
npm install
npx prisma migrate dev
npx prisma db seed
npm run dev

# Docker (all-in-one)
docker compose up --build
docker compose exec api npx prisma db seed
```

### Seed credentials

| Role | Email | Password |
|------|-------|----------|
| USER | john@example.com | password123 |
| USER | jane@example.com | password123 |
| ADMIN | admin@example.com | admin123 |
| USER (inactive) | inactive@example.com | password123 |

---

## 2. Base URL & Headers

```
Base URL: http://localhost:3000/api
```

Every request (except `POST /auth/login`) must include:

```http
Authorization: Bearer <jwt_token>
Content-Type: application/json
```

---

## 3. Authentication Flow

```
1. POST /api/auth/login  →  { token, user }
2. Store token (localStorage / memory)
3. Attach token as Bearer header on every subsequent request
4. On 401 response  →  clear token, redirect to login
5. GET /api/auth/me  →  refresh user profile on page load
```

**Token payload** (decoded — do not rely on these client-side for access control):
```json
{
  "sub": 1,
  "role": "USER",
  "iat": 1234567890,
  "exp": 1234567890
}
```

> ⚠️ **Never use the JWT payload alone to gate UI features.** Always call
> `GET /api/auth/me` to get the authoritative user profile on app load.

---

## 4. Token Storage & Axios Setup

### Recommended Axios instance

```typescript
// src/api/client.ts
import axios from 'axios';

export const apiClient = axios.create({
  baseURL: 'http://localhost:3000/api',
  headers: { 'Content-Type': 'application/json' },
});

// Attach token from storage on every request
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Global 401 handler — redirect to login
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  },
);
```

---

## 5. Response Envelope

### Success — single object

```json
{
  "success": true,
  "data": { ... }
}
```

### Success — paginated list

```json
{
  "success": true,
  "data": [ ... ],
  "meta": {
    "page": 1,
    "pageSize": 10,
    "totalCount": 42,
    "totalPages": 5
  }
}
```

### Error

```json
{
  "success": false,
  "error": {
    "code": "BAD_REQUEST",
    "message": "Validation failed",
    "details": [
      { "field": "amount", "message": "Amount must be greater than zero" }
    ]
  }
}
```

> `details` is only present on **400 validation errors**. All other errors have only
> `code` and `message`.

---

## 6. Error Handling

### HTTP status → UI action mapping

| Status | Code | Frontend Action |
|--------|------|-----------------|
| `400` | `BAD_REQUEST` | Show field-level errors from `error.details` |
| `401` | `UNAUTHORIZED` | Clear token, redirect to `/login` |
| `403` | `FORBIDDEN` | Show "Not allowed" toast/banner — do **not** redirect |
| `404` | `NOT_FOUND` | Show "Not found" state in the current view |
| `409` | `CONFLICT` | Show inline error (e.g., "Cannot edit — expense is already submitted") |
| `500` | `INTERNAL_SERVER_ERROR` | Show generic error toast |

### Extracting field errors (400)

```typescript
// src/api/errors.ts
export interface ApiError {
  code: string;
  message: string;
  details?: Array<{ field: string; message: string }>;
}

export function getFieldErrors(
  error: unknown,
): Record<string, string> {
  const apiError = (error as { response?: { data?: { error?: ApiError } } })
    ?.response?.data?.error;
  if (!apiError?.details) return {};
  return Object.fromEntries(apiError.details.map((d) => [d.field, d.message]));
}
```

---

## 7. Endpoints — Auth

### POST /api/auth/login

Authenticate and receive a JWT token.

```typescript
// Request
interface LoginRequest {
  email: string;    // required, valid email
  password: string; // required, non-empty
}

// Response 200
interface LoginResponse {
  success: true;
  data: {
    token: string;
    user: User;
  };
}
```

**Example:**
```typescript
const { data } = await apiClient.post('/auth/login', {
  email: 'john@example.com',
  password: 'password123',
});
localStorage.setItem('token', data.data.token);
// data.data.user → { id, name, email, role, status, createdAt, updatedAt }
```

**Error messages to surface in the UI:**

| Trigger | `error.message` | UI hint |
|---------|-----------------|---------|
| Wrong password | `"Invalid email or password"` | Generic — do not reveal which field is wrong |
| Unknown email | `"Invalid email or password"` | Same generic message (security) |
| Inactive account | `"Account is inactive"` | Show account-specific message |
| Missing fields | `"Validation failed"` + `details` | Highlight empty fields |

---

### GET /api/auth/me

Get the current user's profile. Call this on app load to restore session.

```typescript
// Response 200
interface MeResponse {
  success: true;
  data: User;
}
```

```typescript
const { data } = await apiClient.get('/auth/me');
// data.data → User object — never includes password_hash
```

---

## 8. Endpoints — Users (Admin)

> All three endpoints require `role === 'ADMIN'`. A USER calling them gets `403`.

### GET /api/users

List all users with optional filtering and pagination.

```typescript
interface UserListQuery {
  page?: number;      // default: 1
  pageSize?: number;  // default: 10, max: 100
  search?: string;    // searches name and email (case-insensitive)
  role?: 'USER' | 'ADMIN';
  status?: 'ACTIVE' | 'INACTIVE';
}

// Response 200
interface UserListResponse {
  success: true;
  data: User[];
  meta: PaginationMeta;
}
```

```typescript
const { data } = await apiClient.get('/users', {
  params: { page: 1, pageSize: 10 },
});
// data.data → User[]
// data.meta → { page, pageSize, totalCount, totalPages }
```

---

### GET /api/users/:id

```typescript
const { data } = await apiClient.get(`/users/${userId}`);
// data.data → User
// 404 if user does not exist
```

---

### PATCH /api/users/:id

Partial update — send only the fields you want to change.

```typescript
interface UpdateUserRequest {
  name?: string;              // 1–255 chars
  role?: 'USER' | 'ADMIN';
  status?: 'ACTIVE' | 'INACTIVE';
}
```

```typescript
// Deactivate a user
await apiClient.patch(`/users/${userId}`, { status: 'INACTIVE' });

// Promote to admin
await apiClient.patch(`/users/${userId}`, { role: 'ADMIN' });
```

---

## 9. Endpoints — Expenses (CRUD)

### POST /api/expenses

Create a new expense. Always created with `status = 'DRAFT'` — the server ignores
any `status` field you send.

```typescript
interface CreateExpenseRequest {
  title: string;        // required, 1–255 chars
  department: string;   // required, 1–100 chars
  category: string;     // required, 1–100 chars
  amount: number;       // required, > 0
  expenseDate: string;  // required, 'YYYY-MM-DD' format
  description?: string; // optional
  priority: 'LOW' | 'MEDIUM' | 'HIGH'; // required
}

// Response 201
interface CreateExpenseResponse {
  success: true;
  data: Expense;
}
```

```typescript
const { data } = await apiClient.post('/expenses', {
  title: 'Office Supplies',
  department: 'Engineering',
  category: 'Supplies',
  amount: 2500,
  expenseDate: '2026-11-15',
  priority: 'LOW',
});
// data.data.status === 'DRAFT' always
// data.data.employeeId === logged-in user's id
```

**Common validation errors:**

| Field | Invalid value | `details[n].message` |
|-------|--------------|----------------------|
| `title` | missing | `"Required"` |
| `amount` | `0` or negative | `"Amount must be greater than zero"` |
| `expenseDate` | `"not-a-date"` | `"Expense date must be a valid date in YYYY-MM-DD format"` |
| `priority` | `"URGENT"` | `"Invalid enum value"` |

---

### GET /api/expenses

List expenses. `USER` sees only their own; `ADMIN` sees all.

```typescript
interface ExpenseListQuery {
  page?: number;        // default: 1
  pageSize?: number;    // default: 10, max: 100
  search?: string;      // searches title + description (case-insensitive)
  status?: ExpenseStatus;
  department?: string;  // exact match
  sortBy?: 'created_at' | 'amount' | 'title' | 'status'; // default: 'created_at'
  sortOrder?: 'asc' | 'desc'; // default: 'desc'
}

// Response 200
interface ExpenseListResponse {
  success: true;
  data: Expense[];
  meta: PaginationMeta;
}
```

```typescript
// All my DRAFT expenses, newest first
const { data } = await apiClient.get('/expenses', {
  params: { status: 'DRAFT', sortBy: 'created_at', sortOrder: 'desc' },
});

// Search across title and description
const { data } = await apiClient.get('/expenses', {
  params: { search: 'travel', page: 1, pageSize: 20 },
});

// Admin: all expenses in Sales, sorted by amount
const { data } = await apiClient.get('/expenses', {
  params: { department: 'Sales', sortBy: 'amount', sortOrder: 'desc' },
});
```

---

### GET /api/expenses/:id

```typescript
// Response 200
interface GetExpenseResponse {
  success: true;
  data: Expense; // includes nested `employee` object
}
```

```typescript
const { data } = await apiClient.get(`/expenses/${expenseId}`);
// data.data.employee → { id, name, email }
// 403 if USER requesting another user's expense
// 404 if expense does not exist
```

---

### PATCH /api/expenses/:id

Partial update. **Only allowed when `status === 'DRAFT'`** — returns `409` otherwise.

```typescript
interface UpdateExpenseRequest {
  title?: string;
  department?: string;
  category?: string;
  amount?: number;        // > 0
  expenseDate?: string;   // 'YYYY-MM-DD'
  description?: string;
  priority?: 'LOW' | 'MEDIUM' | 'HIGH';
  // Note: 'status', 'employeeId', 'createdBy' are silently stripped by the server
}
```

```typescript
// Update amount and description
await apiClient.patch(`/expenses/${expenseId}`, {
  amount: 15000,
  description: 'Updated: includes hotel stay',
});
// 409 if expense is not in DRAFT status
```

---

### DELETE /api/expenses/:id

**Only allowed when `status === 'DRAFT'`** — returns `409` otherwise.

```typescript
// Response 200
interface DeleteExpenseResponse {
  success: true;
  data: { message: 'Expense deleted' };
}
```

```typescript
await apiClient.delete(`/expenses/${expenseId}`);
// 409 if expense is not DRAFT
// 404 if expense does not exist
```

---

## 10. Endpoints — Workflow

> The workflow state machine runs entirely on the backend. The frontend only
> calls the action endpoint and reads the returned `status`.

### POST /api/expenses/:id/submit

Submit a DRAFT expense for processing.

**Result depends on `amount`:**

| Condition | Final `status` |
|-----------|----------------|
| `amount < 5000` | `"COMPLETED"` (auto-approved) |
| `amount >= 5000` | `"APPROVAL_REQUIRED"` |

```typescript
const { data } = await apiClient.post(`/expenses/${expenseId}/submit`);
// data.data.status → 'COMPLETED' or 'APPROVAL_REQUIRED'
```

**Errors:**

| Status | Message | Cause |
|--------|---------|-------|
| `403` | `"You can only access your own expenses"` | USER submitting someone else's expense |
| `409` | `"Cannot transition from {X} to SUBMITTED"` | Expense is not in DRAFT status |

---

### POST /api/expenses/:id/approve

**Admin only.** Approve an `APPROVAL_REQUIRED` expense. Optional comment.

```typescript
interface ApproveExpenseRequest {
  comments?: string; // optional approval note
}

// Response 200 — expense with status 'COMPLETED'
```

```typescript
// Approve without comment
await apiClient.post(`/expenses/${expenseId}/approve`, {});

// Approve with comment
await apiClient.post(`/expenses/${expenseId}/approve`, {
  comments: 'Approved for annual conference',
});
```

**Errors:**

| Status | Message | Cause |
|--------|---------|-------|
| `403` | `"Insufficient permissions"` | Not an ADMIN |
| `403` | `"Cannot approve your own expense"` | Admin approving their own expense |
| `409` | `"Cannot transition from {X} to APPROVED"` | Expense not in APPROVAL_REQUIRED |

---

### POST /api/expenses/:id/reject

**Admin only.** Reject an `APPROVAL_REQUIRED` expense. Comment is **required**.

```typescript
interface RejectExpenseRequest {
  comments: string; // required, non-empty
}

// Response 200 — expense with status 'REJECTED'
```

```typescript
await apiClient.post(`/expenses/${expenseId}/reject`, {
  comments: 'Missing receipts. Please re-submit with supporting documents.',
});
```

**Errors:**

| Status | Message | Cause |
|--------|---------|-------|
| `400` | `"Validation failed"` + `details: [{field:'comments'}]` | Missing or empty `comments` |
| `403` | `"Insufficient permissions"` | Not an ADMIN |
| `403` | `"Cannot reject your own expense"` | Admin rejecting their own expense |
| `409` | `"Cannot transition from {X} to REJECTED"` | Expense not in APPROVAL_REQUIRED |

---

## 11. Endpoints — History

### GET /api/expenses/:id/history

Returns the full workflow audit trail, ordered **oldest → newest**.

```typescript
// Response 200
interface GetHistoryResponse {
  success: true;
  data: HistoryEntry[];
}
```

```typescript
const { data } = await apiClient.get(`/expenses/${expenseId}/history`);
// data.data → HistoryEntry[] sorted by createdAt ASC
```

**What you get for a fully-approved expense (amount ≥ ₹5,000):**

```
1. CREATED         (fromStatus: null       → toStatus: DRAFT)
2. SUBMITTED       (fromStatus: DRAFT      → toStatus: SUBMITTED)
3. PROCESSING      (fromStatus: SUBMITTED  → toStatus: PROCESSING)
4. APPROVAL_REQUESTED (fromStatus: PROCESSING → toStatus: APPROVAL_REQUIRED)
5. APPROVED        (fromStatus: APPROVAL_REQUIRED → toStatus: APPROVED)
6. COMPLETED       (fromStatus: APPROVED   → toStatus: COMPLETED)
```

**What you get for an auto-approved expense (amount < ₹5,000):**

```
1. CREATED     (fromStatus: null       → toStatus: DRAFT)
2. SUBMITTED   (fromStatus: DRAFT      → toStatus: SUBMITTED)
3. PROCESSING  (fromStatus: SUBMITTED  → toStatus: PROCESSING)
4. AUTO_APPROVED (fromStatus: PROCESSING → toStatus: APPROVED)   ← note: not "APPROVED"
5. COMPLETED   (fromStatus: APPROVED   → toStatus: COMPLETED)
```

> **UI tip:** Use `action` (not `toStatus`) to decide what label to show on a
> timeline step. `AUTO_APPROVED` is distinct from `APPROVED` by admin.

---

## 12. Endpoints — Dashboard

### GET /api/dashboard/stats

Role-scoped statistics. `USER` sees only their own expenses.
`ADMIN` sees the entire platform.

```typescript
// Response 200
interface DashboardResponse {
  success: true;
  data: {
    totalExpenses: number;
    totalAmount: number;
    byStatus: {
      DRAFT: number;
      SUBMITTED: number;
      PROCESSING: number;
      APPROVAL_REQUIRED: number;
      APPROVED: number;
      REJECTED: number;
      COMPLETED: number;
      FAILED: number;
    };
  };
}
```

```typescript
const { data } = await apiClient.get('/dashboard/stats');
// All 8 status keys are always present, even when count is 0
// Use byStatus.APPROVAL_REQUIRED for the admin approval badge count
```

> **Chart tip:** `byStatus` always has all 8 keys with values ≥ 0, so you can
> safely feed it to any chart library without null-checks.

---

## 13. Real-Time Events (SSE)

The backend pushes live workflow status changes over a persistent HTTP connection.
Use this to update the expense list/detail view without polling.

### Why SSE instead of WebSocket?

The backend uses SSE (`text/event-stream`). It is unidirectional (server → client),
which is sufficient because the frontend triggers actions via REST and only needs to
*receive* status change notifications.

### Connecting with native `EventSource`

`EventSource` does **not** support custom headers. Use the `?token=` query param:

```typescript
// src/api/sse.ts
export function createExpenseEventSource(token: string): EventSource {
  const url = `http://localhost:3000/api/events/stream?token=${encodeURIComponent(token)}`;
  return new EventSource(url);
}
```

```typescript
// In a React component or hook
const token = localStorage.getItem('token')!;
const es = createExpenseEventSource(token);

// First event on connection
es.addEventListener('connected', () => {
  console.log('SSE connected');
});

// Expense status changed
es.addEventListener('expense_status_change', (e: MessageEvent) => {
  const event = JSON.parse(e.data) as ExpenseStatusChangeEvent;
  console.log(event);
  // { expenseId: 42, fromStatus: 'APPROVAL_REQUIRED', toStatus: 'COMPLETED',
  //   performedBy: 3, timestamp: '2026-11-29T18:30:00.000Z' }

  // Invalidate the expense in your state manager / React Query cache
  queryClient.invalidateQueries({ queryKey: ['expense', event.expenseId] });
  queryClient.invalidateQueries({ queryKey: ['expenses'] });
  queryClient.invalidateQueries({ queryKey: ['dashboard'] });
});

es.onerror = () => {
  // Connection dropped — EventSource auto-reconnects
  console.warn('SSE connection lost, retrying...');
};

// Cleanup on unmount
return () => es.close();
```

### Event types

| Event name | Sent when | Data |
|-----------|-----------|------|
| `connected` | Immediately on connection | `{}` |
| `expense_status_change` | After every workflow transition | `ExpenseStatusChangeEvent` |
| *(comment)* | Every 30 seconds | `: heartbeat` — no `addEventListener` needed |

### `ExpenseStatusChangeEvent` shape

```typescript
interface ExpenseStatusChangeEvent {
  expenseId: number;
  fromStatus: ExpenseStatus;
  toStatus: ExpenseStatus;
  performedBy: number;    // user ID of actor
  timestamp: string;      // ISO 8601
}
```

### React hook example

```typescript
// src/hooks/useExpenseStream.ts
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';

export function useExpenseStream(token: string | null) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!token) return;

    const url = `http://localhost:3000/api/events/stream?token=${encodeURIComponent(token)}`;
    const es = new EventSource(url);

    es.addEventListener('expense_status_change', (e: MessageEvent) => {
      const ev = JSON.parse(e.data) as { expenseId: number };
      void queryClient.invalidateQueries({ queryKey: ['expenses'] });
      void queryClient.invalidateQueries({ queryKey: ['expense', ev.expenseId] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    });

    return () => es.close();
  }, [token, queryClient]);
}
```

---

## 14. Role-Based UI Rules

> Authorization is **always enforced server-side**. These rules are purely for
> hiding/showing UI elements. Never rely on them alone for security.

| Feature | USER | ADMIN |
|---------|------|-------|
| View own expenses | ✅ | ✅ |
| View all expenses | ❌ | ✅ |
| Create expense | ✅ | ✅ |
| Edit own DRAFT expense | ✅ | ✅ |
| Edit any DRAFT expense | ❌ | ✅ |
| Delete own DRAFT expense | ✅ | ✅ |
| Delete any DRAFT expense | ❌ | ✅ |
| Submit own expense | ✅ | ✅ |
| Submit any expense | ❌ | ✅ |
| Approve expense | ❌ | ✅ (not own) |
| Reject expense | ❌ | ✅ (not own) |
| View approval queue | ❌ | ✅ |
| View all users | ❌ | ✅ |
| Update user role/status | ❌ | ✅ |
| View own dashboard | ✅ | ✅ |
| View platform-wide dashboard | ❌ | ✅ |
| Connect to SSE stream | ✅ | ✅ |

### Expense action button visibility

Show action buttons based on the current `status` and the viewer's role:

| Expense `status` | Edit | Delete | Submit | Approve | Reject |
|-----------------|------|--------|--------|---------|--------|
| `DRAFT` | ✅ (owner or admin) | ✅ (owner or admin) | ✅ (owner or admin) | ❌ | ❌ |
| `SUBMITTED` | ❌ | ❌ | ❌ | ❌ | ❌ |
| `PROCESSING` | ❌ | ❌ | ❌ | ❌ | ❌ |
| `APPROVAL_REQUIRED` | ❌ | ❌ | ❌ | ✅ (admin, not owner) | ✅ (admin, not owner) |
| `APPROVED` | ❌ | ❌ | ❌ | ❌ | ❌ |
| `COMPLETED` | ❌ | ❌ | ❌ | ❌ | ❌ |
| `REJECTED` | ❌ | ❌ | ❌ | ❌ | ❌ |
| `FAILED` | ❌ | ❌ | ❌ | ❌ | ❌ |

---

## 15. Workflow State Machine

```
         ┌──────────────────────────────────────────────────────┐
         │                EXPENSE LIFECYCLE                      │
         └──────────────────────────────────────────────────────┘

   User submits                   Auto-approval (amount < ₹5,000)
      │                                      │
      ▼                                      ▼
  [DRAFT] ──submit──► [SUBMITTED] ──► [PROCESSING] ──► [APPROVED] ──► [COMPLETED]
                                          │                            (terminal)
                                          │   Manual approval (amount ≥ ₹5,000)
                                          ▼
                                 [APPROVAL_REQUIRED]
                                   │            │
                              approve        reject
                                │                │
                                ▼                ▼
                           [COMPLETED]       [REJECTED]
                           (terminal)        (terminal)

                       Failure path:
                       [PROCESSING] ──► [FAILED] (terminal)
```

### Threshold rule

| `amount` | Workflow path |
|----------|--------------|
| `< ₹5,000` | DRAFT → SUBMITTED → PROCESSING → *(AUTO_APPROVED)* → APPROVED → COMPLETED |
| `>= ₹5,000` | DRAFT → SUBMITTED → PROCESSING → APPROVAL_REQUIRED → (admin) → COMPLETED or REJECTED |

### Terminal states

`COMPLETED`, `REJECTED`, `FAILED` — no further transitions are possible.
Your UI should not show any action buttons for expenses in these states.

### History actions (for timeline labels)

| `action` value | Meaning |
|----------------|---------|
| `CREATED` | Expense was created |
| `SUBMITTED` | User submitted for review |
| `PROCESSING` | System began evaluating |
| `APPROVAL_REQUESTED` | Above threshold — sent to admin queue |
| `AUTO_APPROVED` | Below threshold — auto-approved by system |
| `APPROVED` | Admin manually approved |
| `COMPLETED` | Fully processed and closed |
| `REJECTED` | Admin rejected with comment |

---

## 16. Reviewer Test Script — End-to-End Flow

This reproduces the exact test the reviewer will run against your frontend.
Each step maps to an API call.

### Step 1 — Login as User

```typescript
POST /api/auth/login
{ email: 'john@example.com', password: 'password123' }

// Expect: 200, data.token (non-empty), data.user.role === 'USER'
// Store: token in localStorage, user in app state
```

### Step 2 — Create expense below ₹5,000

```typescript
POST /api/expenses
{
  title: 'Office Supplies',
  department: 'Engineering',
  category: 'Supplies',
  amount: 2500,
  expenseDate: '2026-11-15',
  priority: 'LOW'
}

// Expect: 201, data.status === 'DRAFT'
// Store: data.id as lowValueExpenseId
```

### Step 3 — Verify it appears in the list

```typescript
GET /api/expenses

// Expect: 200, data array contains expense with id === lowValueExpenseId
```

### Step 4 — Submit the low-value expense

```typescript
POST /api/expenses/${lowValueExpenseId}/submit

// Expect: 200, data.status === 'COMPLETED'  (auto-approved)
```

### Step 5 — Refresh and verify status persists

```typescript
GET /api/expenses/${lowValueExpenseId}

// Expect: 200, data.status === 'COMPLETED'
```

### Step 6 — Create expense at ₹5,000

```typescript
POST /api/expenses
{
  title: 'Client Dinner',
  department: 'Sales',
  category: 'Food',
  amount: 5000,
  expenseDate: '2026-11-20',
  priority: 'MEDIUM'
}

// Expect: 201, data.status === 'DRAFT'
// Store: data.id as highValueExpenseId
```

### Step 7 — Submit the ₹5,000 expense

```typescript
POST /api/expenses/${highValueExpenseId}/submit

// Expect: 200, data.status === 'APPROVAL_REQUIRED'
```

### Step 8 — Login as Admin

```typescript
POST /api/auth/login
{ email: 'admin@example.com', password: 'admin123' }

// Expect: 200, data.user.role === 'ADMIN'
// Store: new token, update user in app state
```

### Step 9 — Admin approves the pending expense

```typescript
POST /api/expenses/${highValueExpenseId}/approve
{}

// Expect: 200, data.status === 'COMPLETED'
```

### Step 10 — Verify history is correct

```typescript
GET /api/expenses/${highValueExpenseId}/history

// Expect: 200, data array with 6 entries
// actions in order: CREATED, SUBMITTED, PROCESSING, APPROVAL_REQUESTED, APPROVED, COMPLETED
```

### Step 11 — Create and submit another high-value expense

```typescript
// Create
POST /api/expenses
{ title: 'Team Dinner', amount: 8750, ... }

// Submit
POST /api/expenses/${rejectedExpenseId}/submit
// Expect: 200, data.status === 'APPROVAL_REQUIRED'
```

### Step 12 — Admin rejects with comment

```typescript
POST /api/expenses/${rejectedExpenseId}/reject
{ comments: 'Missing receipts' }

// Expect: 200, data.status === 'REJECTED'
```

### Step 13 — Verify rejection comment in history

```typescript
GET /api/expenses/${rejectedExpenseId}/history

// Expect: last entry has action === 'REJECTED', comments === 'Missing receipts'
```

### Step 14 — Verify all states persist (simulate refresh)

```typescript
GET /api/expenses/${lowValueExpenseId}   // status === 'COMPLETED'
GET /api/expenses/${highValueExpenseId}  // status === 'COMPLETED'
GET /api/expenses/${rejectedExpenseId}   // status === 'REJECTED'
```

### Step 15 — Attempt admin action as USER

```typescript
// Log back in as john or use john's token
POST /api/expenses/${rejectedExpenseId}/approve
// Expect: 403, error.message === 'Insufficient permissions'

POST /api/expenses/${rejectedExpenseId}/reject
// Expect: 403
```

### Step 16 — Dashboard stats

```typescript
// As Admin
GET /api/dashboard/stats
// Expect: totalExpenses >= 3, byStatus.COMPLETED >= 2, byStatus.REJECTED >= 1

// As User (john)
GET /api/dashboard/stats
// Expect: totalExpenses === 3 (only john's expenses)
```

### Step 17 — Search, filter, pagination

```typescript
GET /api/expenses?search=Dinner          // matches 'Client Dinner' and 'Team Dinner'
GET /api/expenses?status=REJECTED         // only rejected
GET /api/expenses?page=1&pageSize=1       // 1 item, meta.totalPages correct
```

---

## 17. Enum Reference

### ExpenseStatus

```typescript
type ExpenseStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'PROCESSING'
  | 'APPROVAL_REQUIRED'
  | 'APPROVED'
  | 'REJECTED'
  | 'COMPLETED'
  | 'FAILED';
```

### ExpensePriority

```typescript
type ExpensePriority = 'LOW' | 'MEDIUM' | 'HIGH';
```

### UserRole

```typescript
type UserRole = 'USER' | 'ADMIN';
```

### UserStatus

```typescript
type UserStatus = 'ACTIVE' | 'INACTIVE';
```

---

## 18. TypeScript Type Definitions

Copy these into your frontend project (`src/types/api.ts`).

```typescript
// src/types/api.ts

// ─── Shared ──────────────────────────────────────────────────────────────────

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
}

export interface ApiPaginatedSuccess<T> {
  success: true;
  data: T[];
  meta: PaginationMeta;
}

export interface ApiErrorDetail {
  field: string;
  message: string;
}

export interface ApiError {
  success: false;
  error: {
    code:
      | 'BAD_REQUEST'
      | 'UNAUTHORIZED'
      | 'FORBIDDEN'
      | 'NOT_FOUND'
      | 'CONFLICT'
      | 'INTERNAL_SERVER_ERROR';
    message: string;
    details?: ApiErrorDetail[];
  };
}

// ─── Enums ───────────────────────────────────────────────────────────────────

export type UserRole = 'USER' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'INACTIVE';
export type ExpensePriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type ExpenseStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'PROCESSING'
  | 'APPROVAL_REQUIRED'
  | 'APPROVED'
  | 'REJECTED'
  | 'COMPLETED'
  | 'FAILED';

// ─── Domain objects ───────────────────────────────────────────────────────────

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;  // ISO 8601
  updatedAt: string;
}

export interface ExpenseEmployee {
  id: number;
  name: string;
  email: string;
}

export interface Expense {
  id: number;
  title: string;
  employeeId: number;
  department: string;
  category: string;
  amount: number;
  expenseDate: string;  // 'YYYY-MM-DD'
  description: string | null;
  priority: ExpensePriority;
  status: ExpenseStatus;
  createdBy: number;
  createdAt: string;
  updatedAt: string;
  employee: ExpenseEmployee;
}

export interface HistoryPerformer {
  id: number;
  name: string;
}

export interface HistoryEntry {
  id: number;
  expenseId: number;
  fromStatus: ExpenseStatus | null;  // null for the first CREATED entry
  toStatus: ExpenseStatus;
  action: string;  // 'CREATED' | 'SUBMITTED' | 'PROCESSING' | 'APPROVAL_REQUESTED'
                   // | 'AUTO_APPROVED' | 'APPROVED' | 'COMPLETED' | 'REJECTED'
  comments: string | null;
  performedBy: number;
  createdAt: string;
  performer: HistoryPerformer;
}

export interface DashboardStats {
  totalExpenses: number;
  totalAmount: number;
  byStatus: Record<ExpenseStatus, number>;
}

// ─── SSE event ────────────────────────────────────────────────────────────────

export interface ExpenseStatusChangeEvent {
  expenseId: number;
  fromStatus: ExpenseStatus;
  toStatus: ExpenseStatus;
  performedBy: number;
  timestamp: string;
}

// ─── Request bodies ───────────────────────────────────────────────────────────

export interface LoginRequest {
  email: string;
  password: string;
}

export interface CreateExpenseRequest {
  title: string;
  department: string;
  category: string;
  amount: number;
  expenseDate: string;
  description?: string;
  priority: ExpensePriority;
}

export type UpdateExpenseRequest = Partial<Omit<CreateExpenseRequest, 'priority'>> & {
  priority?: ExpensePriority;
};

export interface ApproveExpenseRequest {
  comments?: string;
}

export interface RejectExpenseRequest {
  comments: string;  // required
}

export interface UpdateUserRequest {
  name?: string;
  role?: UserRole;
  status?: UserStatus;
}
```

---

*Generated from `docs/API_SPECIFICATION.md` and `docs/PRD.md`.*
*Backend source: `expense-tracker-api` — Node.js 20 · Express · PostgreSQL 16 · Prisma 5.*
