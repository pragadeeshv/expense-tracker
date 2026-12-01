# Backend API Specification Document

**Expense Management & Approval Platform — REST API Contracts**

Document purpose: Define the complete HTTP contract for every API endpoint — method, URL, authentication, authorization, request schema, response schema, validation rules, and error responses. This is the **implementation reference** for backend development and the **integration reference** for frontend consumption. Derived from the [PRD](./PRD.md) and aligned with the [Technical Design](./TECHNICAL_DESIGN.md), [Database Design](./DATABASE_DESIGN.md), and [Business Rules](./BUSINESS_RULES.md).

---

## Table of Contents

1. [Conventions](#1-conventions)
2. [API Module Summary](#2-api-module-summary)
3. [Authentication Module](#3-authentication-module)
   - 3.1 [POST /api/auth/login](#31-post-apiauthlogin)
   - 3.2 [GET /api/auth/me](#32-get-apiauthme)
4. [User Management Module](#4-user-management-module)
   - 4.1 [GET /api/users](#41-get-apiusers)
   - 4.2 [GET /api/users/:id](#42-get-apiusersid)
   - 4.3 [PATCH /api/users/:id](#43-patch-apiusersid)
5. [Expense CRUD Module](#5-expense-crud-module)
   - 5.1 [POST /api/expenses](#51-post-apiexpenses)
   - 5.2 [GET /api/expenses](#52-get-apiexpenses)
   - 5.3 [GET /api/expenses/:id](#53-get-apiexpensesid)
   - 5.4 [PATCH /api/expenses/:id](#54-patch-apiexpensesid)
   - 5.5 [DELETE /api/expenses/:id](#55-delete-apiexpensesid)
6. [Workflow Module](#6-workflow-module)
   - 6.1 [POST /api/expenses/:id/submit](#61-post-apiexpensesidsubmit)
   - 6.2 [POST /api/expenses/:id/approve](#62-post-apiexpensesidapprove)
   - 6.3 [POST /api/expenses/:id/reject](#63-post-apiexpensesidreject)
7. [History Module](#7-history-module)
   - 7.1 [GET /api/expenses/:id/history](#71-get-apiexpensesidhistory)
8. [Dashboard Module](#8-dashboard-module)
   - 8.1 [GET /api/dashboard/stats](#81-get-apidashboardstats)
9. [Real-Time Events Module](#9-real-time-events-module)
   - 9.1 [GET /api/events/stream](#91-get-apieventsstream)

---

## 1. Conventions

### 1.1 Base URL

```
http://localhost:3000/api
```

### 1.2 Authentication Header

All authenticated endpoints require:

```
Authorization: Bearer <jwt_token>
```

### 1.3 Content Type

All request and response bodies use `application/json`, except the SSE endpoint which uses `text/event-stream`.

### 1.4 Success Response Envelope

```json
{
  "success": true,
  "data": { ... }
}
```

Paginated list responses include a `meta` object:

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

### 1.5 Error Response Envelope

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable description",
    "details": [ ... ]
  }
}
```

`details` is present only for validation errors (array of `{ field, message }` objects). It is omitted for all other error types.

### 1.6 Standard Error Codes

| HTTP Status | Error Code | When Used |
|---|---|---|
| 400 | `BAD_REQUEST` | Validation failure, malformed input |
| 401 | `UNAUTHORIZED` | Missing/invalid/expired token, bad credentials |
| 403 | `FORBIDDEN` | Insufficient role, not owner, self-approval |
| 404 | `NOT_FOUND` | Resource does not exist |
| 409 | `CONFLICT` | Invalid status transition, non-DRAFT edit/delete |
| 500 | `INTERNAL_SERVER_ERROR` | Unexpected server error |

### 1.7 Common Path Parameters

| Parameter | Type | Description |
|---|---|---|
| `:id` | Integer | Resource identifier (auto-incrementing PK) |

### 1.8 Shared Object Schemas

**UserObject** (returned in responses — never includes `password_hash`):

```json
{
  "id": 1,
  "name": "John Doe",
  "email": "john@example.com",
  "role": "USER",
  "status": "ACTIVE",
  "createdAt": "2026-11-29T10:00:00.000Z",
  "updatedAt": "2026-11-29T10:00:00.000Z"
}
```

**ExpenseObject**:

```json
{
  "id": 1,
  "title": "Client Meeting Travel",
  "employeeId": 1,
  "department": "Sales",
  "category": "Travel",
  "amount": 12500.00,
  "expenseDate": "2026-11-10",
  "description": "Travel expenses for client meeting",
  "priority": "HIGH",
  "status": "DRAFT",
  "createdBy": 1,
  "createdAt": "2026-11-29T10:00:00.000Z",
  "updatedAt": "2026-11-29T10:00:00.000Z",
  "employee": {
    "id": 1,
    "name": "John Doe",
    "email": "john@example.com"
  }
}
```

**HistoryEntryObject**:

```json
{
  "id": 1,
  "expenseId": 42,
  "fromStatus": "DRAFT",
  "toStatus": "SUBMITTED",
  "action": "SUBMITTED",
  "comments": null,
  "performedBy": 1,
  "createdAt": "2026-11-29T10:05:00.000Z",
  "performer": {
    "id": 1,
    "name": "John Doe"
  }
}
```

---

## 2. API Module Summary

| # | Module | Endpoint | Method | Auth | Role |
|---|---|---|---|---|---|
| 1 | Authentication | `/api/auth/login` | POST | No | — |
| 2 | Authentication | `/api/auth/me` | GET | Yes | Any |
| 3 | User Management | `/api/users` | GET | Yes | ADMIN |
| 4 | User Management | `/api/users/:id` | GET | Yes | ADMIN |
| 5 | User Management | `/api/users/:id` | PATCH | Yes | ADMIN |
| 6 | Expense CRUD | `/api/expenses` | POST | Yes | Any |
| 7 | Expense CRUD | `/api/expenses` | GET | Yes | Any |
| 8 | Expense CRUD | `/api/expenses/:id` | GET | Yes | Any |
| 9 | Expense CRUD | `/api/expenses/:id` | PATCH | Yes | Any |
| 10 | Expense CRUD | `/api/expenses/:id` | DELETE | Yes | Any |
| 11 | Workflow | `/api/expenses/:id/submit` | POST | Yes | Any |
| 12 | Workflow | `/api/expenses/:id/approve` | POST | Yes | ADMIN |
| 13 | Workflow | `/api/expenses/:id/reject` | POST | Yes | ADMIN |
| 14 | History | `/api/expenses/:id/history` | GET | Yes | Any |
| 15 | Dashboard | `/api/dashboard/stats` | GET | Yes | Any |
| 16 | Real-Time Events | `/api/events/stream` | GET | Yes | Any |

**Endpoint count by module:**

| Module | Endpoints |
|---|---|
| Authentication | 2 |
| User Management | 3 |
| Expense CRUD | 5 |
| Workflow | 3 |
| History | 1 |
| Dashboard | 1 |
| Real-Time Events | 1 |
| **Total** | **16** |

---

## 3. Authentication Module

### 3.1 POST /api/auth/login

Authenticate a user with email and password, receive a JWT token.

| Property | Value |
|---|---|
| **URL** | `/api/auth/login` |
| **Method** | `POST` |
| **Authentication** | Not required |
| **Authorization** | None |
| **Business Rules** | `AUTH-1`, `AUTH-2`, `AUTH-3`, `AUTH-4` |

**Request Body:**

| Field | Type | Required | Validation | Description |
|---|---|---|---|---|
| `email` | string | Yes | Valid email format | User's login email |
| `password` | string | Yes | Non-empty | User's plaintext password |

```json
{
  "email": "john@example.com",
  "password": "password123"
}
```

**Response — 200 OK:**

```json
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": 1,
      "name": "John Doe",
      "email": "john@example.com",
      "role": "USER",
      "status": "ACTIVE",
      "createdAt": "2026-11-29T10:00:00.000Z",
      "updatedAt": "2026-11-29T10:00:00.000Z"
    }
  }
}
```

**Error Responses:**

| Status | Code | Message | Trigger |
|---|---|---|---|
| 400 | `BAD_REQUEST` | `"Validation failed"` | Missing email or password, invalid email format |
| 401 | `UNAUTHORIZED` | `"Invalid email or password"` | Email not found or password mismatch |
| 401 | `UNAUTHORIZED` | `"Account is inactive"` | User status is `INACTIVE` |

---

### 3.2 GET /api/auth/me

Retrieve the profile of the currently authenticated user.

| Property | Value |
|---|---|
| **URL** | `/api/auth/me` |
| **Method** | `GET` |
| **Authentication** | Required |
| **Authorization** | Any authenticated user |
| **Business Rules** | `AUTH-9`, `AUTH-10` |

**Request Body:** None

**Response — 200 OK:**

```json
{
  "success": true,
  "data": {
    "id": 1,
    "name": "John Doe",
    "email": "john@example.com",
    "role": "USER",
    "status": "ACTIVE",
    "createdAt": "2026-11-29T10:00:00.000Z",
    "updatedAt": "2026-11-29T10:00:00.000Z"
  }
}
```

**Error Responses:**

| Status | Code | Message | Trigger |
|---|---|---|---|
| 401 | `UNAUTHORIZED` | `"Missing or malformed authorization header"` | No `Authorization` header or not `Bearer` format |
| 401 | `UNAUTHORIZED` | `"Invalid or expired token"` | Expired JWT, invalid signature, user not found |

---

## 4. User Management Module

### 4.1 GET /api/users

List all users. Admin only.

| Property | Value |
|---|---|
| **URL** | `/api/users` |
| **Method** | `GET` |
| **Authentication** | Required |
| **Authorization** | `ADMIN` only |
| **Business Rules** | `USR-1`, `USR-6` |

**Query Parameters:**

| Parameter | Type | Required | Default | Validation | Description |
|---|---|---|---|---|---|
| `page` | integer | No | `1` | ≥ 1 | Page number |
| `pageSize` | integer | No | `10` | 1–100 | Items per page |
| `search` | string | No | — | — | Search by name or email (ILIKE) |
| `role` | string | No | — | `USER` or `ADMIN` | Filter by role |
| `status` | string | No | — | `ACTIVE` or `INACTIVE` | Filter by account status |

**Response — 200 OK:**

```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "name": "John Doe",
      "email": "john@example.com",
      "role": "USER",
      "status": "ACTIVE",
      "createdAt": "2026-11-29T10:00:00.000Z",
      "updatedAt": "2026-11-29T10:00:00.000Z"
    }
  ],
  "meta": {
    "page": 1,
    "pageSize": 10,
    "totalCount": 3,
    "totalPages": 1
  }
}
```

**Error Responses:**

| Status | Code | Message | Trigger |
|---|---|---|---|
| 401 | `UNAUTHORIZED` | `"Invalid or expired token"` | Not authenticated |
| 403 | `FORBIDDEN` | `"Insufficient permissions"` | User role is not `ADMIN` |

---

### 4.2 GET /api/users/:id

Get a single user by ID. Admin only.

| Property | Value |
|---|---|
| **URL** | `/api/users/:id` |
| **Method** | `GET` |
| **Authentication** | Required |
| **Authorization** | `ADMIN` only |
| **Business Rules** | `USR-2`, `USR-6` |

**Path Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `id` | integer | User ID |

**Response — 200 OK:**

```json
{
  "success": true,
  "data": {
    "id": 1,
    "name": "John Doe",
    "email": "john@example.com",
    "role": "USER",
    "status": "ACTIVE",
    "createdAt": "2026-11-29T10:00:00.000Z",
    "updatedAt": "2026-11-29T10:00:00.000Z"
  }
}
```

**Error Responses:**

| Status | Code | Message | Trigger |
|---|---|---|---|
| 401 | `UNAUTHORIZED` | `"Invalid or expired token"` | Not authenticated |
| 403 | `FORBIDDEN` | `"Insufficient permissions"` | User role is not `ADMIN` |
| 404 | `NOT_FOUND` | `"User not found"` | No user with given ID |

---

### 4.3 PATCH /api/users/:id

Update a user's profile. Admin only.

| Property | Value |
|---|---|
| **URL** | `/api/users/:id` |
| **Method** | `PATCH` |
| **Authentication** | Required |
| **Authorization** | `ADMIN` only |
| **Business Rules** | `USR-3`, `USR-4`, `USR-6`, `USR-8` |

**Path Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `id` | integer | User ID |

**Request Body** (all fields optional — partial update):

| Field | Type | Required | Validation | Description |
|---|---|---|---|---|
| `name` | string | No | 1–255 characters | Display name |
| `role` | string | No | `USER` or `ADMIN` | User role |
| `status` | string | No | `ACTIVE` or `INACTIVE` | Account status |

```json
{
  "status": "INACTIVE"
}
```

**Response — 200 OK:**

```json
{
  "success": true,
  "data": {
    "id": 1,
    "name": "John Doe",
    "email": "john@example.com",
    "role": "USER",
    "status": "INACTIVE",
    "createdAt": "2026-11-29T10:00:00.000Z",
    "updatedAt": "2026-11-29T12:00:00.000Z"
  }
}
```

**Error Responses:**

| Status | Code | Message | Trigger |
|---|---|---|---|
| 400 | `BAD_REQUEST` | `"Validation failed"` | Invalid field values |
| 401 | `UNAUTHORIZED` | `"Invalid or expired token"` | Not authenticated |
| 403 | `FORBIDDEN` | `"Insufficient permissions"` | User role is not `ADMIN` |
| 404 | `NOT_FOUND` | `"User not found"` | No user with given ID |

---

## 5. Expense CRUD Module

### 5.1 POST /api/expenses

Create a new expense in `DRAFT` status.

| Property | Value |
|---|---|
| **URL** | `/api/expenses` |
| **Method** | `POST` |
| **Authentication** | Required |
| **Authorization** | Any authenticated user (`USER`, `ADMIN`) |
| **Business Rules** | `EXP-CREATE-1` through `EXP-CREATE-5`, `CRUD-C-1` through `CRUD-C-5` |

**Request Body:**

| Field | Type | Required | Validation | Description |
|---|---|---|---|---|
| `title` | string | Yes | 1–255 characters | Expense title |
| `department` | string | Yes | 1–100 characters | Department name |
| `category` | string | Yes | 1–100 characters | Expense category |
| `amount` | number | Yes | > 0 | Amount in ₹ (INR) |
| `expenseDate` | string | Yes | Valid ISO date (`YYYY-MM-DD`) | Date the expense was incurred |
| `description` | string | No | — | Detailed description |
| `priority` | string | Yes | `LOW`, `MEDIUM`, or `HIGH` | Priority level |

```json
{
  "title": "Client Meeting Travel",
  "department": "Sales",
  "category": "Travel",
  "amount": 12500,
  "expenseDate": "2026-11-10",
  "description": "Travel expenses for client meeting",
  "priority": "HIGH"
}
```

**Server-Side Overrides:**
- `status` → forced to `DRAFT` (ignored if sent by client)
- `employeeId` → set to `req.user.id`
- `createdBy` → set to `req.user.id`

**Response — 201 Created:**

```json
{
  "success": true,
  "data": {
    "id": 1,
    "title": "Client Meeting Travel",
    "employeeId": 1,
    "department": "Sales",
    "category": "Travel",
    "amount": 12500.00,
    "expenseDate": "2026-11-10",
    "description": "Travel expenses for client meeting",
    "priority": "HIGH",
    "status": "DRAFT",
    "createdBy": 1,
    "createdAt": "2026-11-29T10:00:00.000Z",
    "updatedAt": "2026-11-29T10:00:00.000Z",
    "employee": {
      "id": 1,
      "name": "John Doe",
      "email": "john@example.com"
    }
  }
}
```

**Error Responses:**

| Status | Code | Message | Trigger |
|---|---|---|---|
| 400 | `BAD_REQUEST` | `"Validation failed"` | Missing required fields, invalid types, amount ≤ 0, invalid priority |
| 401 | `UNAUTHORIZED` | `"Invalid or expired token"` | Not authenticated |

**Validation Error Detail Example:**

```json
{
  "success": false,
  "error": {
    "code": "BAD_REQUEST",
    "message": "Validation failed",
    "details": [
      { "field": "title", "message": "Title is required" },
      { "field": "amount", "message": "Amount must be greater than zero" }
    ]
  }
}
```

---

### 5.2 GET /api/expenses

List expenses with search, filtering, sorting, and pagination.

| Property | Value |
|---|---|
| **URL** | `/api/expenses` |
| **Method** | `GET` |
| **Authentication** | Required |
| **Authorization** | Any authenticated user |
| **Business Rules** | `CRUD-R-1` through `CRUD-R-8`, `OWN-2`, `OWN-3` |

**Visibility:**
- `USER` → sees only their own expenses (filtered by `employee_id = req.user.id`)
- `ADMIN` → sees all expenses

**Query Parameters:**

| Parameter | Type | Required | Default | Validation | Description |
|---|---|---|---|---|---|
| `page` | integer | No | `1` | ≥ 1 | Page number |
| `pageSize` | integer | No | `10` | 1–100 | Items per page |
| `search` | string | No | — | — | Search in `title` and `description` (case-insensitive ILIKE) |
| `status` | string | No | — | Valid `ExpenseStatus` enum value | Filter by status |
| `department` | string | No | — | — | Filter by department (exact match) |
| `category` | string | No | — | — | Filter by category (exact match) |
| `priority` | string | No | — | `LOW`, `MEDIUM`, `HIGH` | Filter by priority |
| `startDate` | string | No | — | `YYYY-MM-DD` | Expense date on or after |
| `endDate` | string | No | — | `YYYY-MM-DD` | Expense date on or before |
| `sortBy` | string | No | `created_at` | `id`, `created_at`, `expense_date`, `amount`, `title`, `status` | Sort column |
| `sortOrder` | string | No | `desc` | `asc` or `desc` | Sort direction |

**Example Request:**

```
GET /api/expenses?page=1&pageSize=10&status=DRAFT&department=Sales&sortBy=amount&sortOrder=desc
```

**Response — 200 OK:**

```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "title": "Client Meeting Travel",
      "employeeId": 1,
      "department": "Sales",
      "category": "Travel",
      "amount": 12500.00,
      "expenseDate": "2026-11-10",
      "description": "Travel expenses for client meeting",
      "priority": "HIGH",
      "status": "DRAFT",
      "createdBy": 1,
      "createdAt": "2026-11-29T10:00:00.000Z",
      "updatedAt": "2026-11-29T10:00:00.000Z",
      "employee": {
        "id": 1,
        "name": "John Doe",
        "email": "john@example.com"
      }
    }
  ],
  "meta": {
    "page": 1,
    "pageSize": 10,
    "totalCount": 1,
    "totalPages": 1
  }
}
```

**Empty List Response — 200 OK:**

```json
{
  "success": true,
  "data": [],
  "meta": {
    "page": 1,
    "pageSize": 10,
    "totalCount": 0,
    "totalPages": 0
  }
}
```

**Error Responses:**

| Status | Code | Message | Trigger |
|---|---|---|---|
| 400 | `BAD_REQUEST` | `"Validation failed"` | Invalid query parameters (e.g., non-numeric page, invalid sortBy) |
| 401 | `UNAUTHORIZED` | `"Invalid or expired token"` | Not authenticated |

---

### 5.3 GET /api/expenses/:id

Get a single expense with full details.

| Property | Value |
|---|---|
| **URL** | `/api/expenses/:id` |
| **Method** | `GET` |
| **Authentication** | Required |
| **Authorization** | Any authenticated user (ownership enforced for `USER`) |
| **Business Rules** | `CRUD-R-9`, `CRUD-R-10`, `CRUD-R-11`, `OWN-5` |

**Path Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `id` | integer | Expense ID |

**Response — 200 OK:**

```json
{
  "success": true,
  "data": {
    "id": 1,
    "title": "Client Meeting Travel",
    "employeeId": 1,
    "department": "Sales",
    "category": "Travel",
    "amount": 12500.00,
    "expenseDate": "2026-11-10",
    "description": "Travel expenses for client meeting",
    "priority": "HIGH",
    "status": "DRAFT",
    "createdBy": 1,
    "createdAt": "2026-11-29T10:00:00.000Z",
    "updatedAt": "2026-11-29T10:00:00.000Z",
    "employee": {
      "id": 1,
      "name": "John Doe",
      "email": "john@example.com"
    }
  }
}
```

**Error Responses:**

| Status | Code | Message | Trigger |
|---|---|---|---|
| 401 | `UNAUTHORIZED` | `"Invalid or expired token"` | Not authenticated |
| 403 | `FORBIDDEN` | `"You can only access your own expenses"` | `USER` accessing another user's expense |
| 404 | `NOT_FOUND` | `"Expense not found"` | No expense with given ID |

---

### 5.4 PATCH /api/expenses/:id

Update an expense. Only allowed when status is `DRAFT`.

| Property | Value |
|---|---|
| **URL** | `/api/expenses/:id` |
| **Method** | `PATCH` |
| **Authentication** | Required |
| **Authorization** | Any authenticated user (ownership enforced for `USER`) |
| **Business Rules** | `EXP-EDIT-1` through `EXP-EDIT-5`, `CRUD-U-1` through `CRUD-U-5` |

**Path Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `id` | integer | Expense ID |

**Request Body** (all fields optional — partial update):

| Field | Type | Required | Validation | Description |
|---|---|---|---|---|
| `title` | string | No | 1–255 characters | Expense title |
| `department` | string | No | 1–100 characters | Department name |
| `category` | string | No | 1–100 characters | Expense category |
| `amount` | number | No | > 0 | Amount in ₹ |
| `expenseDate` | string | No | Valid ISO date | Date the expense was incurred |
| `description` | string | No | — | Detailed description |
| `priority` | string | No | `LOW`, `MEDIUM`, or `HIGH` | Priority level |

**Ignored/stripped fields:** `status`, `employeeId`, `createdBy`

```json
{
  "amount": 15000,
  "description": "Updated: includes hotel stay"
}
```

**Response — 200 OK:**

```json
{
  "success": true,
  "data": {
    "id": 1,
    "title": "Client Meeting Travel",
    "employeeId": 1,
    "department": "Sales",
    "category": "Travel",
    "amount": 15000.00,
    "expenseDate": "2026-11-10",
    "description": "Updated: includes hotel stay",
    "priority": "HIGH",
    "status": "DRAFT",
    "createdBy": 1,
    "createdAt": "2026-11-29T10:00:00.000Z",
    "updatedAt": "2026-11-29T12:00:00.000Z",
    "employee": {
      "id": 1,
      "name": "John Doe",
      "email": "john@example.com"
    }
  }
}
```

**Error Responses:**

| Status | Code | Message | Trigger |
|---|---|---|---|
| 400 | `BAD_REQUEST` | `"Validation failed"` | Invalid field values (e.g., amount ≤ 0) |
| 401 | `UNAUTHORIZED` | `"Invalid or expired token"` | Not authenticated |
| 403 | `FORBIDDEN` | `"You can only access your own expenses"` | `USER` editing another user's expense |
| 404 | `NOT_FOUND` | `"Expense not found"` | No expense with given ID |
| 409 | `CONFLICT` | `"Expense can only be edited in DRAFT status"` | Expense status is not `DRAFT` |

---

### 5.5 DELETE /api/expenses/:id

Delete an expense. Only allowed when status is `DRAFT`.

| Property | Value |
|---|---|
| **URL** | `/api/expenses/:id` |
| **Method** | `DELETE` |
| **Authentication** | Required |
| **Authorization** | Any authenticated user (ownership enforced for `USER`) |
| **Business Rules** | `EXP-DEL-1` through `EXP-DEL-4`, `CRUD-D-1` through `CRUD-D-4` |

**Path Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `id` | integer | Expense ID |

**Request Body:** None

**Response — 200 OK:**

```json
{
  "success": true,
  "data": {
    "message": "Expense deleted"
  }
}
```

**Error Responses:**

| Status | Code | Message | Trigger |
|---|---|---|---|
| 401 | `UNAUTHORIZED` | `"Invalid or expired token"` | Not authenticated |
| 403 | `FORBIDDEN` | `"You can only access your own expenses"` | `USER` deleting another user's expense |
| 404 | `NOT_FOUND` | `"Expense not found"` | No expense with given ID |
| 409 | `CONFLICT` | `"Expense can only be deleted in DRAFT status"` | Expense status is not `DRAFT` |

---

## 6. Workflow Module

### 6.1 POST /api/expenses/:id/submit

Submit a draft expense for processing. Triggers the workflow state machine.

- If `amount < ₹5,000`: auto-approval chain → final status `COMPLETED`
- If `amount >= ₹5,000`: stops at `APPROVAL_REQUIRED` for admin review

| Property | Value |
|---|---|
| **URL** | `/api/expenses/:id/submit` |
| **Method** | `POST` |
| **Authentication** | Required |
| **Authorization** | Any authenticated user (ownership enforced) |
| **Business Rules** | `AUTO-1` through `AUTO-8`, `WF-TRANS-1` through `WF-TRANS-3` |

**Path Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `id` | integer | Expense ID |

**Request Body:** None

**Response — 200 OK (auto-approved, amount < ₹5,000):**

```json
{
  "success": true,
  "data": {
    "id": 1,
    "title": "Office Supplies",
    "employeeId": 1,
    "department": "Engineering",
    "category": "Supplies",
    "amount": 2500.00,
    "expenseDate": "2026-11-15",
    "description": "Pens, notebooks, and printer cartridges",
    "priority": "LOW",
    "status": "COMPLETED",
    "createdBy": 1,
    "createdAt": "2026-11-29T10:00:00.000Z",
    "updatedAt": "2026-11-29T10:05:00.000Z",
    "employee": {
      "id": 1,
      "name": "John Doe",
      "email": "john@example.com"
    }
  }
}
```

**Response — 200 OK (manual approval required, amount >= ₹5,000):**

```json
{
  "success": true,
  "data": {
    "id": 2,
    "title": "Client Meeting Travel",
    "employeeId": 1,
    "department": "Sales",
    "category": "Travel",
    "amount": 12500.00,
    "expenseDate": "2026-11-10",
    "description": "Travel expenses for client meeting",
    "priority": "HIGH",
    "status": "APPROVAL_REQUIRED",
    "createdBy": 1,
    "createdAt": "2026-11-29T10:00:00.000Z",
    "updatedAt": "2026-11-29T10:05:00.000Z",
    "employee": {
      "id": 1,
      "name": "John Doe",
      "email": "john@example.com"
    }
  }
}
```

**Error Responses:**

| Status | Code | Message | Trigger |
|---|---|---|---|
| 401 | `UNAUTHORIZED` | `"Invalid or expired token"` | Not authenticated |
| 403 | `FORBIDDEN` | `"You can only access your own expenses"` | `USER` submitting another user's expense |
| 404 | `NOT_FOUND` | `"Expense not found"` | No expense with given ID |
| 409 | `CONFLICT` | `"Cannot transition from {current} to SUBMITTED"` | Expense is not in `DRAFT` status |

---

### 6.2 POST /api/expenses/:id/approve

Approve an expense that is waiting for admin approval. Transitions atomically to `COMPLETED`.

| Property | Value |
|---|---|
| **URL** | `/api/expenses/:id/approve` |
| **Method** | `POST` |
| **Authentication** | Required |
| **Authorization** | `ADMIN` only |
| **Business Rules** | `APPR-1` through `APPR-7`, `AUTHZ-6` |

**Path Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `id` | integer | Expense ID |

**Request Body** (optional):

| Field | Type | Required | Validation | Description |
|---|---|---|---|---|
| `comments` | string | No | — | Optional approval comment |

```json
{
  "comments": "Approved for annual conference"
}
```

Or with an empty body: `{}`

**Response — 200 OK:**

```json
{
  "success": true,
  "data": {
    "id": 2,
    "title": "Client Meeting Travel",
    "employeeId": 1,
    "department": "Sales",
    "category": "Travel",
    "amount": 12500.00,
    "expenseDate": "2026-11-10",
    "description": "Travel expenses for client meeting",
    "priority": "HIGH",
    "status": "COMPLETED",
    "createdBy": 1,
    "createdAt": "2026-11-29T10:00:00.000Z",
    "updatedAt": "2026-11-29T14:00:00.000Z",
    "employee": {
      "id": 1,
      "name": "John Doe",
      "email": "john@example.com"
    }
  }
}
```

**Error Responses:**

| Status | Code | Message | Trigger |
|---|---|---|---|
| 401 | `UNAUTHORIZED` | `"Invalid or expired token"` | Not authenticated |
| 403 | `FORBIDDEN` | `"Insufficient permissions"` | User role is not `ADMIN` |
| 403 | `FORBIDDEN` | `"Cannot approve your own expense"` | Admin is the expense owner |
| 404 | `NOT_FOUND` | `"Expense not found"` | No expense with given ID |
| 409 | `CONFLICT` | `"Cannot transition from {current} to APPROVED"` | Expense is not in `APPROVAL_REQUIRED` status |

---

### 6.3 POST /api/expenses/:id/reject

Reject an expense that is waiting for admin approval. Rejection comment is mandatory.

| Property | Value |
|---|---|
| **URL** | `/api/expenses/:id/reject` |
| **Method** | `POST` |
| **Authentication** | Required |
| **Authorization** | `ADMIN` only |
| **Business Rules** | `REJ-1` through `REJ-9`, `AUTHZ-7` |

**Path Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `id` | integer | Expense ID |

**Request Body:**

| Field | Type | Required | Validation | Description |
|---|---|---|---|---|
| `comments` | string | **Yes** | Non-empty (min 1 character) | Reason for rejection |

```json
{
  "comments": "Missing receipts. Please attach all relevant documents."
}
```

**Response — 200 OK:**

```json
{
  "success": true,
  "data": {
    "id": 2,
    "title": "Client Meeting Travel",
    "employeeId": 1,
    "department": "Sales",
    "category": "Travel",
    "amount": 12500.00,
    "expenseDate": "2026-11-10",
    "description": "Travel expenses for client meeting",
    "priority": "HIGH",
    "status": "REJECTED",
    "createdBy": 1,
    "createdAt": "2026-11-29T10:00:00.000Z",
    "updatedAt": "2026-11-29T14:00:00.000Z",
    "employee": {
      "id": 1,
      "name": "John Doe",
      "email": "john@example.com"
    }
  }
}
```

**Error Responses:**

| Status | Code | Message | Trigger |
|---|---|---|---|
| 400 | `BAD_REQUEST` | `"Validation failed"` | Missing or empty `comments` field |
| 401 | `UNAUTHORIZED` | `"Invalid or expired token"` | Not authenticated |
| 403 | `FORBIDDEN` | `"Insufficient permissions"` | User role is not `ADMIN` |
| 403 | `FORBIDDEN` | `"Cannot reject your own expense"` | Admin is the expense owner |
| 404 | `NOT_FOUND` | `"Expense not found"` | No expense with given ID |
| 409 | `CONFLICT` | `"Cannot transition from {current} to REJECTED"` | Expense is not in `APPROVAL_REQUIRED` status |

**Validation Error Detail:**

```json
{
  "success": false,
  "error": {
    "code": "BAD_REQUEST",
    "message": "Validation failed",
    "details": [
      { "field": "comments", "message": "Rejection comment is required" }
    ]
  }
}
```

---

## 7. History Module

### 7.1 GET /api/expenses/:id/history

Get the complete workflow history for an expense, ordered chronologically.

| Property | Value |
|---|---|
| **URL** | `/api/expenses/:id/history` |
| **Method** | `GET` |
| **Authentication** | Required |
| **Authorization** | Any authenticated user (ownership enforced for `USER`) |
| **Business Rules** | `HIST-1` through `HIST-8`, `OWN-2`, `OWN-3` |

**Path Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `id` | integer | Expense ID |

**Response — 200 OK:**

```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "expenseId": 2,
      "fromStatus": null,
      "toStatus": "DRAFT",
      "action": "CREATED",
      "comments": null,
      "performedBy": 1,
      "createdAt": "2026-11-29T10:00:00.000Z",
      "performer": {
        "id": 1,
        "name": "John Doe"
      }
    },
    {
      "id": 2,
      "expenseId": 2,
      "fromStatus": "DRAFT",
      "toStatus": "SUBMITTED",
      "action": "SUBMITTED",
      "comments": null,
      "performedBy": 1,
      "createdAt": "2026-11-29T10:05:00.000Z",
      "performer": {
        "id": 1,
        "name": "John Doe"
      }
    },
    {
      "id": 3,
      "expenseId": 2,
      "fromStatus": "SUBMITTED",
      "toStatus": "PROCESSING",
      "action": "PROCESSING",
      "comments": null,
      "performedBy": 3,
      "createdAt": "2026-11-29T10:05:00.000Z",
      "performer": {
        "id": 3,
        "name": "Admin User"
      }
    },
    {
      "id": 4,
      "expenseId": 2,
      "fromStatus": "PROCESSING",
      "toStatus": "APPROVAL_REQUIRED",
      "action": "APPROVAL_REQUESTED",
      "comments": "Amount requires admin approval",
      "performedBy": 3,
      "createdAt": "2026-11-29T10:05:00.000Z",
      "performer": {
        "id": 3,
        "name": "Admin User"
      }
    },
    {
      "id": 5,
      "expenseId": 2,
      "fromStatus": "APPROVAL_REQUIRED",
      "toStatus": "REJECTED",
      "action": "REJECTED",
      "comments": "Missing receipts. Please attach all relevant documents.",
      "performedBy": 3,
      "createdAt": "2026-11-29T14:00:00.000Z",
      "performer": {
        "id": 3,
        "name": "Admin User"
      }
    }
  ]
}
```

**Notes:**
- History entries are ordered by `created_at ASC` (oldest first)
- The first entry always has `fromStatus: null` and `action: "CREATED"`
- The `performer` object is included for every entry to display the actor in the UI timeline

**Error Responses:**

| Status | Code | Message | Trigger |
|---|---|---|---|
| 401 | `UNAUTHORIZED` | `"Invalid or expired token"` | Not authenticated |
| 403 | `FORBIDDEN` | `"You can only access your own expenses"` | `USER` accessing another user's expense history |
| 404 | `NOT_FOUND` | `"Expense not found"` | No expense with given ID |

---

## 8. Dashboard Module

### 8.1 GET /api/dashboard/stats

Get aggregated expense statistics for the dashboard.

| Property | Value |
|---|---|
| **URL** | `/api/dashboard/stats` |
| **Method** | `GET` |
| **Authentication** | Required |
| **Authorization** | Any authenticated user |
| **Business Rules** | `DASH-1` through `DASH-5` |

**Visibility:**
- `USER` → statistics scoped to their own expenses only
- `ADMIN` → aggregate statistics across all expenses

**Request Body:** None

**Response — 200 OK (as USER):**

```json
{
  "success": true,
  "data": {
    "totalExpenses": 5,
    "totalAmount": 32500.00,
    "byStatus": {
      "DRAFT": 2,
      "SUBMITTED": 0,
      "PROCESSING": 0,
      "APPROVAL_REQUIRED": 1,
      "APPROVED": 0,
      "REJECTED": 1,
      "COMPLETED": 1,
      "FAILED": 0
    }
  }
}
```

**Response — 200 OK (as ADMIN):**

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

**Notes:**
- All 8 status keys are always present, even when count is 0 — ensures the frontend can render charts consistently
- `totalAmount` is the sum of all expense amounts (regardless of status)
- Statistics are computed fresh from the database on every request (no caching in MVP)

**Error Responses:**

| Status | Code | Message | Trigger |
|---|---|---|---|
| 401 | `UNAUTHORIZED` | `"Invalid or expired token"` | Not authenticated |

---

## 9. Real-Time Events Module

### 9.1 GET /api/events/stream

Server-Sent Events (SSE) endpoint for real-time workflow status updates.

| Property | Value |
|---|---|
| **URL** | `/api/events/stream` |
| **Method** | `GET` |
| **Authentication** | Required |
| **Authorization** | Any authenticated user |
| **Content-Type** | `text/event-stream` |
| **Business Rules** | `SSE-1` through `SSE-7` |

**Request Headers:**

```
Authorization: Bearer <jwt_token>
Accept: text/event-stream
```

> **Note:** Native `EventSource` does not support custom headers. The token can alternatively be passed as a query parameter: `GET /api/events/stream?token=<jwt_token>`. The server must support both methods.

**Connection Response Headers:**

```
Content-Type: text/event-stream
Cache-Control: no-cache
Connection: keep-alive
```

**Event: `connected`** (sent immediately on connection):

```
event: connected
data: {}
```

**Event: `expense_status_change`** (sent on every workflow transition):

```
event: expense_status_change
data: {"expenseId":42,"fromStatus":"APPROVAL_REQUIRED","toStatus":"COMPLETED","performedBy":3,"timestamp":"2026-11-29T18:30:00.000Z"}
```

**Event Payload Schema:**

| Field | Type | Description |
|---|---|---|
| `expenseId` | integer | ID of the affected expense |
| `fromStatus` | string | Status before the transition |
| `toStatus` | string | Status after the transition |
| `performedBy` | integer | User ID of the actor |
| `timestamp` | string (ISO 8601) | Timestamp of the transition |

**Heartbeat** (sent every 30 seconds to keep connection alive):

```
: heartbeat
```

**Connection Lifecycle:**
1. Client opens connection → server sends `connected` event
2. Server sends `expense_status_change` events as they occur
3. Server sends heartbeat comments every 30 seconds
4. Client closes connection → server cleans up event listener

**Error Responses:**

| Status | Code | Message | Trigger |
|---|---|---|---|
| 401 | `UNAUTHORIZED` | `"Invalid or expired token"` | Not authenticated or invalid token |

---

## Appendix A: Complete Validation Rules Summary

| Endpoint | Field | Type | Required | Rule |
|---|---|---|---|---|
| `POST /auth/login` | `email` | string | Yes | Valid email format |
| `POST /auth/login` | `password` | string | Yes | Non-empty |
| `POST /expenses` | `title` | string | Yes | 1–255 chars |
| `POST /expenses` | `department` | string | Yes | 1–100 chars |
| `POST /expenses` | `category` | string | Yes | 1–100 chars |
| `POST /expenses` | `amount` | number | Yes | > 0 |
| `POST /expenses` | `expenseDate` | string | Yes | Valid ISO date |
| `POST /expenses` | `description` | string | No | — |
| `POST /expenses` | `priority` | string | Yes | `LOW` / `MEDIUM` / `HIGH` |
| `PATCH /expenses/:id` | *(same fields)* | *(same types)* | No | Same rules, all optional |
| `POST /expenses/:id/reject` | `comments` | string | Yes | Non-empty (min 1 char) |
| `POST /expenses/:id/approve` | `comments` | string | No | — |
| `PATCH /users/:id` | `name` | string | No | 1–255 chars |
| `PATCH /users/:id` | `role` | string | No | `USER` / `ADMIN` |
| `PATCH /users/:id` | `status` | string | No | `ACTIVE` / `INACTIVE` |
| `GET /expenses` | `page` | integer | No | ≥ 1 (default: 1) |
| `GET /expenses` | `pageSize` | integer | No | 1–100 (default: 10) |
| `GET /expenses` | `search` | string | No | — |
| `GET /expenses` | `status` | string | No | Valid `ExpenseStatus` |
| `GET /expenses` | `department` | string | No | — |
| `GET /expenses` | `sortBy` | string | No | `created_at` / `amount` / `title` / `status` |
| `GET /expenses` | `sortOrder` | string | No | `asc` / `desc` |

---

## Appendix B: Authorization Matrix

| Endpoint | No Auth | USER | ADMIN | Ownership Check |
|---|---|---|---|---|
| `POST /auth/login` | ✅ | — | — | — |
| `GET /auth/me` | ❌ 401 | ✅ | ✅ | — |
| `GET /users` | ❌ 401 | ❌ 403 | ✅ | — |
| `GET /users/:id` | ❌ 401 | ❌ 403 | ✅ | — |
| `PATCH /users/:id` | ❌ 401 | ❌ 403 | ✅ | — |
| `POST /expenses` | ❌ 401 | ✅ | ✅ | — |
| `GET /expenses` | ❌ 401 | ✅ (own) | ✅ (all) | Auto-filtered |
| `GET /expenses/:id` | ❌ 401 | ✅ (own) | ✅ (any) | Service layer |
| `PATCH /expenses/:id` | ❌ 401 | ✅ (own, DRAFT) | ✅ (any, DRAFT) | Service layer |
| `DELETE /expenses/:id` | ❌ 401 | ✅ (own, DRAFT) | ✅ (any, DRAFT) | Service layer |
| `POST /expenses/:id/submit` | ❌ 401 | ✅ (own, DRAFT) | ✅ (any, DRAFT) | Service layer |
| `POST /expenses/:id/approve` | ❌ 401 | ❌ 403 | ✅ (not own) | Self-approval blocked |
| `POST /expenses/:id/reject` | ❌ 401 | ❌ 403 | ✅ (not own) | Self-rejection blocked |
| `GET /expenses/:id/history` | ❌ 401 | ✅ (own) | ✅ (any) | Service layer |
| `GET /dashboard/stats` | ❌ 401 | ✅ (own) | ✅ (all) | Auto-scoped |
| `GET /events/stream` | ❌ 401 | ✅ | ✅ | — |

---

## Appendix C: HTTP Status Code Quick Reference

| Status | Meaning | Typical Triggers in This API |
|---|---|---|
| `200` | OK | Successful GET, PATCH, DELETE, workflow actions |
| `201` | Created | Successful POST (create expense) |
| `400` | Bad Request | Validation failure (Zod), missing required fields |
| `401` | Unauthorized | No token, expired token, invalid credentials |
| `403` | Forbidden | Wrong role, not owner, self-approval/rejection |
| `404` | Not Found | Resource ID does not exist |
| `409` | Conflict | Invalid status transition, non-DRAFT edit/delete |
| `500` | Internal Server Error | Unhandled exceptions |
