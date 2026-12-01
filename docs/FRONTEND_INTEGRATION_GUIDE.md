# Frontend Integration Guide

> Authoritative API contracts for the Expense Management & Approval Platform frontend.
> All types, endpoints, and behaviours documented here are derived from the actual
> `expense-tracker-api` backend implementation.

---

## Table of Contents

1. [Environment & Base URL](#1-environment--base-url)
2. [Authentication](#2-authentication)
3. [Common Response Envelopes](#3-common-response-envelopes)
4. [TypeScript Interfaces (DTOs)](#4-typescript-interfaces-dtos)
5. [API Endpoints](#5-api-endpoints)
   - 5.1 [Auth](#51-auth)
   - 5.2 [Users (ADMIN)](#52-users-admin-only)
   - 5.3 [Expenses](#53-expenses)
   - 5.4 [Workflow](#54-workflow)
   - 5.5 [History](#55-history)
   - 5.6 [Dashboard](#56-dashboard)
   - 5.7 [Health](#57-health)
6. [Pagination](#6-pagination)
7. [Error Reference](#7-error-reference)
8. [Workflow State Machine](#8-workflow-state-machine)
9. [Real-Time Updates (SSE)](#9-real-time-updates-sse)
10. [Seed Data & Test Credentials](#10-seed-data--test-credentials)
11. [CORS & Headers](#11-cors--headers)
12. [Swagger / OpenAPI](#12-swagger--openapi)

---

## 1. Environment & Base URL

| Variable | Default | Description |
|----------|---------|-------------|
| `VITE_API_BASE_URL` | `http://localhost:3000/api` | Backend REST API root |

All endpoint paths in this document are **relative to the base URL**.
For example, `POST /auth/login` means `POST http://localhost:3000/api/auth/login`.

---

## 2. Authentication

The backend uses **JWT Bearer token** authentication.

### Flow

1. Call `POST /auth/login` with `{ email, password }`.
2. Receive `{ token, user }` on success.
3. Store the `token` in application memory (recommended) or `localStorage`.
4. Attach `Authorization: Bearer <token>` to every subsequent request.
5. On app mount / page refresh, call `GET /auth/me` to revalidate the session.
6. If any request returns `401`, clear the token and redirect to `/login`.

### Token Details

| Property | Value |
|----------|-------|
| Algorithm | HS256 (symmetric) |
| Expiry | 24 hours (configurable via `JWT_EXPIRES_IN`) |
| Payload claims | `sub` (user ID), `role` (USER / ADMIN), `iat`, `exp` |

### Axios Interceptor Pattern

```typescript
import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api',
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = getStoredToken(); // your token accessor
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      clearToken();
      window.location.href = '/login';
    }
    return Promise.reject(error);
  },
);

export default api;
```

---

## 3. Common Response Envelopes

Every API response follows one of these shapes.

### Success (single resource)

```typescript
interface ApiResponse<T> {
  success: true;
  data: T;
}
```

### Success (paginated list)

```typescript
interface PaginatedResponse<T> {
  success: true;
  data: T[];
  meta: PaginationMeta;
}
```

### Error

```typescript
interface ApiErrorResponse {
  success: false;
  error: {
    code: string;       // e.g. "BAD_REQUEST", "UNAUTHORIZED"
    message: string;    // human-readable description
    details?: Array<{   // present on 400 validation errors
      field: string;
      message: string;
    }>;
  };
}
```

---

## 4. TypeScript Interfaces (DTOs)

These mirror the backend DTOs exactly (camelCase). Use these as your frontend type definitions.

### Enums

```typescript
type UserRole = 'USER' | 'ADMIN';
type UserStatus = 'ACTIVE' | 'INACTIVE';

type ExpenseStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'PROCESSING'
  | 'APPROVAL_REQUIRED'
  | 'APPROVED'
  | 'REJECTED'
  | 'COMPLETED'
  | 'FAILED';

type ExpensePriority = 'LOW' | 'MEDIUM' | 'HIGH';
```

### UserDTO

```typescript
interface UserDTO {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;   // ISO 8601
  updatedAt: string;   // ISO 8601
}
```

### ExpenseDTO

```typescript
interface ExpenseDTO {
  id: number;
  title: string;
  employeeId: number;
  department: string;
  category: string;
  amount: number;        // float, e.g. 12500.00
  expenseDate: string;   // "YYYY-MM-DD"
  description: string | null;
  priority: ExpensePriority;
  status: ExpenseStatus;
  createdBy: number;
  createdAt: string;     // ISO 8601
  updatedAt: string;     // ISO 8601
  employee: {
    id: number;
    name: string;
    email: string;
  };
}
```

### HistoryEntryDTO

```typescript
interface HistoryEntryDTO {
  id: number;
  expenseId: number;
  fromStatus: ExpenseStatus | null;
  toStatus: ExpenseStatus;
  action: string;          // "CREATED" | "SUBMITTED" | "PROCESSING" | "AUTO_APPROVED" | "APPROVED" | "REJECTED" | "COMPLETED" | "APPROVAL_REQUESTED"
  comments: string | null;
  performedBy: number;
  createdAt: string;       // ISO 8601
  performer: {
    id: number;
    name: string;
    email: string;
    role: UserRole;
  };
}
```

### PaginationMeta

```typescript
interface PaginationMeta {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}
```

### DashboardStats

```typescript
interface DashboardStats {
  totalExpenses: number;
  totalAmount: number;        // float
  byStatus: Record<ExpenseStatus, number>;   // all 8 statuses always present
  byDepartment: Record<string, number>;
  pendingApprovals: number;
  recentActivity: Array<{
    id: number;
    title: string;
    amount: number;
    status: ExpenseStatus;
    updated_at: string;       // ISO 8601 (note: snake_case from backend)
  }>;
}
```

### SSE Event Payload

```typescript
interface ExpenseStatusChangeEvent {
  expenseId: number;
  fromStatus: ExpenseStatus;
  toStatus: ExpenseStatus;
  employeeId: number;
  performedBy: number;
  timestamp: string;   // ISO 8601
}
```

---

## 5. API Endpoints

### 5.1 Auth

#### `POST /auth/login`

Log in with email and password.

| Property | Detail |
|----------|--------|
| Auth | None |
| Content-Type | `application/json` |

**Request Body**

```typescript
{
  email: string;      // valid email format
  password: string;   // min 1 character
}
```

**Success Response** `200`

```typescript
{
  success: true;
  data: {
    token: string;    // JWT
    user: UserDTO;
  };
}
```

**Error Responses**

| Code | Condition |
|------|-----------|
| 400 | Validation failed (missing/invalid email or password) |
| 401 | Invalid email or password |
| 401 | Account is inactive |

---

#### `GET /auth/me`

Get the authenticated user's profile.

| Property | Detail |
|----------|--------|
| Auth | Bearer token |

**Success Response** `200`

```typescript
{ success: true; data: UserDTO }
```

**Error Responses**

| Code | Condition |
|------|-----------|
| 401 | Missing, invalid, or expired token |

---

### 5.2 Users (ADMIN only)

All user endpoints require ADMIN role. A non-admin caller receives `403 FORBIDDEN`.

#### `GET /users`

List all users with pagination, search, and filters.

| Property | Detail |
|----------|--------|
| Auth | Bearer token (ADMIN) |

**Query Parameters**

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| `page` | integer | 1 | Page number (1-indexed) |
| `pageSize` | integer | 10 | Items per page (1-100) |
| `search` | string | -- | Search by name or email (case-insensitive) |
| `role` | string | -- | Filter: `USER` or `ADMIN` |
| `status` | string | -- | Filter: `ACTIVE` or `INACTIVE` |

**Success Response** `200`

```typescript
{
  success: true;
  data: UserDTO[];
  meta: PaginationMeta;
}
```

---

#### `GET /users/:id`

Get a single user by ID.

| Property | Detail |
|----------|--------|
| Auth | Bearer token (ADMIN) |

**Success Response** `200`

```typescript
{ success: true; data: UserDTO }
```

**Error Responses**

| Code | Condition |
|------|-----------|
| 404 | User not found |

---

#### `PATCH /users/:id`

Update a user's name, role, or status. At least one field required.

| Property | Detail |
|----------|--------|
| Auth | Bearer token (ADMIN) |
| Content-Type | `application/json` |

**Request Body**

```typescript
{
  name?: string;                    // 1-255 chars
  role?: 'USER' | 'ADMIN';
  status?: 'ACTIVE' | 'INACTIVE';
}
```

**Success Response** `200`

```typescript
{ success: true; data: UserDTO }
```

**Error Responses**

| Code | Condition |
|------|-----------|
| 400 | Validation failed or no fields provided |
| 404 | User not found |

---

### 5.3 Expenses

#### `POST /expenses`

Create a new expense. Status is forced to `DRAFT`. The `employeeId` and `createdBy` are set to the authenticated user's ID.

| Property | Detail |
|----------|--------|
| Auth | Bearer token |
| Content-Type | `application/json` |

**Request Body**

```typescript
{
  title: string;        // 1-255 chars, required
  department: string;   // 1-100 chars, required
  category: string;     // 1-100 chars, required
  amount: number;       // must be > 0, required
  expenseDate: string;  // "YYYY-MM-DD" format, required
  description?: string; // optional, defaults to ""
  priority: 'LOW' | 'MEDIUM' | 'HIGH';  // required
}
```

**Success Response** `201`

```typescript
{ success: true; data: ExpenseDTO }
```

**Error Responses**

| Code | Condition |
|------|-----------|
| 400 | Validation failed |

---

#### `GET /expenses`

List expenses. `USER` sees only their own expenses; `ADMIN` sees all.

| Property | Detail |
|----------|--------|
| Auth | Bearer token |

**Query Parameters**

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| `page` | integer | 1 | Page number |
| `pageSize` | integer | 10 | Items per page (1-100) |
| `search` | string | -- | Search in title and description (case-insensitive) |
| `status` | ExpenseStatus | -- | Filter by status |
| `department` | string | -- | Filter by department |
| `sortBy` | string | `created_at` | One of: `created_at`, `amount`, `title`, `status` |
| `sortOrder` | string | `desc` | `asc` or `desc` |
| `startDate` | string | -- | Filter expenses on or after this date (expense_date) |
| `endDate` | string | -- | Filter expenses on or before this date (expense_date) |

**Success Response** `200`

```typescript
{
  success: true;
  data: ExpenseDTO[];
  meta: PaginationMeta;
}
```

---

#### `GET /expenses/:id`

Get a single expense. `USER` can only view their own expenses; `ADMIN` can view any.

| Property | Detail |
|----------|--------|
| Auth | Bearer token |

**Success Response** `200`

```typescript
{ success: true; data: ExpenseDTO }
```

**Error Responses**

| Code | Condition |
|------|-----------|
| 403 | Not expense owner (USER role) |
| 404 | Expense not found |

---

#### `PATCH /expenses/:id`

Update a `DRAFT` expense. Only the owner (or ADMIN) can edit.

| Property | Detail |
|----------|--------|
| Auth | Bearer token |
| Content-Type | `application/json` |

**Request Body** (all fields optional, at least one expected)

```typescript
{
  title?: string;
  department?: string;
  category?: string;
  amount?: number;        // must be > 0
  expenseDate?: string;   // "YYYY-MM-DD"
  description?: string;
  priority?: 'LOW' | 'MEDIUM' | 'HIGH';
}
```

**Success Response** `200`

```typescript
{ success: true; data: ExpenseDTO }
```

**Error Responses**

| Code | Condition |
|------|-----------|
| 400 | Validation failed |
| 403 | Not expense owner (USER role) |
| 404 | Expense not found |
| 409 | Expense is not in DRAFT status |

---

#### `DELETE /expenses/:id`

Delete a `DRAFT` expense. Only the owner (or ADMIN) can delete. History is cascade-deleted.

| Property | Detail |
|----------|--------|
| Auth | Bearer token |

**Success Response** `200`

```typescript
{
  success: true;
  data: { message: "Expense deleted" };
}
```

**Error Responses**

| Code | Condition |
|------|-----------|
| 403 | Not expense owner (USER role) |
| 404 | Expense not found |
| 409 | Expense is not in DRAFT status |

---

### 5.4 Workflow

#### `POST /expenses/:id/submit`

Submit a `DRAFT` expense. Triggers the workflow state machine:

- **amount < 5000**: auto-approval chain -- `DRAFT -> SUBMITTED -> PROCESSING -> APPROVED -> COMPLETED`
- **amount >= 5000**: manual path -- `DRAFT -> SUBMITTED -> PROCESSING -> APPROVAL_REQUIRED`

The final status is returned in the response. Only the owner (or ADMIN) can submit.

| Property | Detail |
|----------|--------|
| Auth | Bearer token |

**Request Body**: None

**Success Response** `200`

```typescript
{ success: true; data: ExpenseDTO }   // status is COMPLETED or APPROVAL_REQUIRED
```

**Error Responses**

| Code | Condition |
|------|-----------|
| 403 | Not expense owner (USER role) |
| 404 | Expense not found |
| 409 | Expense is not in DRAFT status |

---

#### `POST /expenses/:id/approve`

Approve an `APPROVAL_REQUIRED` expense. ADMIN only. Transitions `APPROVAL_REQUIRED -> APPROVED -> COMPLETED`.

Self-approval is blocked (admin cannot approve their own expense).

| Property | Detail |
|----------|--------|
| Auth | Bearer token (ADMIN) |
| Content-Type | `application/json` |

**Request Body**

```typescript
{
  comments?: string;   // optional approval comment
}
```

**Success Response** `200`

```typescript
{ success: true; data: ExpenseDTO }   // status is COMPLETED
```

**Error Responses**

| Code | Condition |
|------|-----------|
| 403 | Not ADMIN, or self-approval attempt |
| 404 | Expense not found |
| 409 | Expense is not in APPROVAL_REQUIRED status |

---

#### `POST /expenses/:id/reject`

Reject an `APPROVAL_REQUIRED` expense. ADMIN only. Transitions to `REJECTED` (terminal state).

Self-rejection is blocked.

| Property | Detail |
|----------|--------|
| Auth | Bearer token (ADMIN) |
| Content-Type | `application/json` |

**Request Body**

```typescript
{
  comments: string;   // REQUIRED -- rejection reason
}
```

**Success Response** `200`

```typescript
{ success: true; data: ExpenseDTO }   // status is REJECTED
```

**Error Responses**

| Code | Condition |
|------|-----------|
| 400 | Missing rejection comment |
| 403 | Not ADMIN, or self-rejection attempt |
| 404 | Expense not found |
| 409 | Expense is not in APPROVAL_REQUIRED status |

---

### 5.5 History

#### `GET /expenses/:id/history`

Get the complete audit trail for an expense, ordered chronologically (oldest first).

`USER` can only view history for their own expenses; `ADMIN` can view any.

| Property | Detail |
|----------|--------|
| Auth | Bearer token |

**Success Response** `200`

```typescript
{
  success: true;
  data: HistoryEntryDTO[];   // ordered by createdAt ASC
}
```

**Error Responses**

| Code | Condition |
|------|-----------|
| 403 | Not expense owner (USER role) |
| 404 | Expense not found |

---

### 5.6 Dashboard

#### `GET /dashboard/stats`

Get expense statistics. `USER` sees stats for their own expenses only; `ADMIN` sees aggregate stats across all expenses.

| Property | Detail |
|----------|--------|
| Auth | Bearer token |

**Success Response** `200`

```typescript
{
  success: true;
  data: DashboardStats;
}
```

The `byStatus` object always contains all 8 status keys, even if the count is 0:

```json
{
  "DRAFT": 5,
  "SUBMITTED": 3,
  "PROCESSING": 0,
  "APPROVAL_REQUIRED": 8,
  "APPROVED": 2,
  "REJECTED": 4,
  "COMPLETED": 20,
  "FAILED": 0
}
```

---

### 5.7 Health

#### `GET /health`

Service health check (no authentication required).

**Success Response** `200`

```typescript
{
  success: true;
  data: {
    status: "ok";
    db: "connected";
    timestamp: string;   // ISO 8601
  };
}
```

**Error Response** `503`

```typescript
{
  success: false;
  error: { code: "SERVICE_UNAVAILABLE"; message: "Database connection failed" };
}
```

---

## 6. Pagination

All list endpoints (`GET /expenses`, `GET /users`) use a consistent pagination contract.

### Request

| Param | Type | Default | Constraints |
|-------|------|---------|-------------|
| `page` | integer | 1 | >= 1 |
| `pageSize` | integer | 10 | 1 -- 100 |

### Response Meta

```typescript
interface PaginationMeta {
  page: number;        // current page (1-indexed)
  pageSize: number;    // items per page
  totalCount: number;  // total items matching the filters
  totalPages: number;  // ceil(totalCount / pageSize)
}
```

The `data` array may be empty if the page is beyond the total range.

---

## 7. Error Reference

| HTTP Code | Error Code | When It Occurs |
|-----------|-----------|----------------|
| 400 | `BAD_REQUEST` | Validation failed (Zod). `details` array contains per-field errors: `[{ field, message }]` |
| 401 | `UNAUTHORIZED` | Missing/malformed/expired token, invalid credentials, inactive account |
| 403 | `FORBIDDEN` | Insufficient role (e.g. USER calling admin endpoint), not expense owner, self-approve/reject |
| 404 | `NOT_FOUND` | Resource does not exist. Message format: `"<Resource> not found"` (e.g. "Expense not found") |
| 409 | `CONFLICT` | Invalid workflow transition (e.g. editing a non-DRAFT expense). Message format: `"Cannot transition from X to Y"` or `"Expense can only be <action> in DRAFT status"` |
| 500 | `INTERNAL_SERVER_ERROR` | Unexpected server error. Message: `"An unexpected error occurred"` (no implementation details exposed) |

### Error Response Shape

```typescript
{
  success: false;
  error: {
    code: string;
    message: string;
    details?: Array<{ field: string; message: string }>;  // only on 400
  };
}
```

---

## 8. Workflow State Machine

```
                                    amount < 5000 (auto-approval)
                   ┌──────────────────────────────────────────────────────┐
                   │                                                      v
 ┌───────┐   ┌───────────┐   ┌────────────┐   ┌──────────┐   ┌───────────┐
 │ DRAFT │──>│ SUBMITTED │──>│ PROCESSING │──>│ APPROVED │──>│ COMPLETED │
 └───────┘   └───────────┘   └────────────┘   └──────────┘   └───────────┘
                                   │                              ^
                                   │ amount >= 5000               │
                                   v                              │
                            ┌───────────────────┐    approve      │
                            │ APPROVAL_REQUIRED  │────────────────┘
                            └───────────────────┘
                                   │
                                   │ reject
                                   v
                              ┌──────────┐
                              │ REJECTED │  (terminal)
                              └──────────┘

                            ┌──────────┐
                            │  FAILED  │  (terminal, from PROCESSING)
                            └──────────┘
```

### Transition Rules

| From | To | Trigger | Actor |
|------|----|---------|-------|
| (none) | DRAFT | `POST /expenses` (create) | User |
| DRAFT | SUBMITTED | `POST /expenses/:id/submit` | User (owner) |
| SUBMITTED | PROCESSING | Automatic (part of submit) | System |
| PROCESSING | APPROVED | Auto-approve (amount < 5000) | System |
| PROCESSING | APPROVAL_REQUIRED | Manual path (amount >= 5000) | System |
| PROCESSING | FAILED | System failure | System |
| APPROVAL_REQUIRED | APPROVED | `POST /expenses/:id/approve` | Admin |
| APPROVED | COMPLETED | Automatic (follows approve) | System |
| APPROVAL_REQUIRED | REJECTED | `POST /expenses/:id/reject` | Admin |

### History Actions

Each transition creates one or more `ExpenseHistory` entries. The `action` field values are:

| Action | Description |
|--------|-------------|
| `CREATED` | Expense was created (from_status = null) |
| `SUBMITTED` | User submitted the expense |
| `PROCESSING` | System began processing |
| `AUTO_APPROVED` | System auto-approved (amount < 5000) |
| `APPROVAL_REQUESTED` | System flagged for manual approval (amount >= 5000) |
| `APPROVED` | Admin approved the expense |
| `REJECTED` | Admin rejected the expense |
| `COMPLETED` | Expense reached final completed state |

### Auto-Approve Threshold

The threshold is configurable via the `AUTO_APPROVE_THRESHOLD` environment variable (default: `5000`).

- amount < threshold: auto-approval (4 history entries created atomically)
- amount >= threshold: stops at APPROVAL_REQUIRED (3 history entries created atomically)

---

## 9. Real-Time Updates (SSE)

The backend uses **Server-Sent Events** for real-time expense status updates.

### Endpoint

```
GET /events/stream?token=<jwt_token>
```

The `token` query parameter is required because the browser's native `EventSource` API cannot set custom headers.

### Event Types

| Event Name | When | Payload |
|------------|------|---------|
| `connected` | Immediately on connection | `{}` (empty object) |
| `expense_status_change` | After each workflow transition | `ExpenseStatusChangeEvent` |
| `: heartbeat` | Every 30 seconds | (SSE comment, no data) |

### Payload Shape

```typescript
interface ExpenseStatusChangeEvent {
  expenseId: number;
  fromStatus: ExpenseStatus;
  toStatus: ExpenseStatus;
  employeeId: number;
  performedBy: number;
  timestamp: string;   // ISO 8601
}
```

### Filtering

- **USER** receives events only for expenses where `employeeId` matches their user ID.
- **ADMIN** receives all events.

### Frontend Integration Example

```typescript
function connectSSE(token: string, onEvent: (event: ExpenseStatusChangeEvent) => void): EventSource {
  const url = `${import.meta.env.VITE_API_BASE_URL}/events/stream?token=${token}`;
  const eventSource = new EventSource(url);

  eventSource.addEventListener('connected', () => {
    console.log('SSE connected');
  });

  eventSource.addEventListener('expense_status_change', (e: MessageEvent) => {
    const data: ExpenseStatusChangeEvent = JSON.parse(e.data);
    onEvent(data);
  });

  eventSource.onerror = () => {
    console.error('SSE connection error, will auto-reconnect');
    // EventSource auto-reconnects by default
  };

  return eventSource;
}
```

---

## 10. Seed Data & Test Credentials

### Users

| Name | Email | Password | Role | Status |
|------|-------|----------|------|--------|
| John Doe | `john@example.com` | `password123` | USER | ACTIVE |
| Jane Smith | `jane@example.com` | `password123` | USER | ACTIVE |
| Admin User | `admin@example.com` | `admin123` | ADMIN | ACTIVE |
| Inactive User | `inactive@example.com` | `password123` | USER | INACTIVE |

### Expenses

| ID | Title | Owner | Department | Amount | Status |
|----|-------|-------|------------|--------|--------|
| 1 | Office Supplies | John | Engineering | 2,500 | DRAFT |
| 2 | Client Meeting Travel | John | Engineering | 12,500 | DRAFT |
| 3 | Software License | Jane | Sales | 4,999 | SUBMITTED |
| 4 | Team Dinner | Jane | Sales | 8,750 | APPROVAL_REQUIRED |
| 5 | Conference Registration | John | Engineering | 15,000 | COMPLETED |

### Departments in Seed Data

- Engineering
- Sales

### Categories in Seed Data

- Supplies, Travel, Software, Food, Training

---

## 11. CORS & Headers

### CORS Configuration

| Setting | Value |
|---------|-------|
| Allowed Origins | `http://localhost:5173` (configurable via `CORS_ORIGIN`, comma-separated) |
| Credentials | `true` |
| Allowed Methods | `GET, POST, PATCH, DELETE, OPTIONS` |
| Allowed Headers | `Content-Type, Authorization, X-Request-Id` |
| Exposed Headers | `X-Request-Id` |

### Request ID

Every response includes an `X-Request-Id` header (UUID v4). The frontend can pass its own `X-Request-Id` header for request correlation, or the backend will generate one.

---

## 12. Swagger / OpenAPI

Interactive API documentation is available at:

```
http://localhost:3000/api/docs
```

The raw OpenAPI JSON spec can be fetched at:

```
GET /docs.json
```

The Swagger UI supports "Authorize" for persisting the JWT token across requests during manual testing.
