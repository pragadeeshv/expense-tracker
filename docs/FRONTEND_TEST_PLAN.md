# Frontend Test Plan

> Testing scenarios, tooling, mock patterns, and coverage targets for the
> Expense Management & Approval Platform frontend.
> References: `FRONTEND_INTEGRATION_GUIDE.md` (API contracts), `FRONTEND_TECHNICAL_DESIGN.md` (architecture).

---

## Table of Contents

1. [Testing Stack](#1-testing-stack)
2. [Test Directory Structure](#2-test-directory-structure)
3. [MSW Mock Setup](#3-msw-mock-setup)
4. [Unit Tests](#4-unit-tests)
5. [Integration Tests](#5-integration-tests)
6. [End-to-End Tests (Playwright)](#6-end-to-end-tests-playwright)
7. [Error Handling Tests](#7-error-handling-tests)
8. [SSE Tests](#8-sse-tests)
9. [Accessibility Tests](#9-accessibility-tests)
10. [Coverage Targets](#10-coverage-targets)
11. [Test Scripts](#11-test-scripts)

---

## 1. Testing Stack

| Tool | Purpose | Version |
|------|---------|---------|
| Jest | Test runner and assertion library | 29.x |
| React Testing Library (RTL) | DOM-based component testing | 16.x |
| `@testing-library/user-event` | Realistic user interaction simulation | 14.x |
| `@testing-library/jest-dom` | Custom DOM matchers (`toBeInTheDocument`, `toHaveTextContent`) | 6.x |
| MSW (Mock Service Worker) | API request interception for unit/integration tests | 2.x |
| Playwright | End-to-end browser testing (optional but strongly preferred) | 1.x |
| `jest-environment-jsdom` | Browser-like environment for Jest | 29.x |

---

## 2. Test Directory Structure

```
frontend/
├── src/
│   ├── features/
│   │   ├── auth/__tests__/               # Auth feature unit/integration tests
│   │   ├── dashboard/__tests__/          # Dashboard feature tests
│   │   ├── expenses/__tests__/           # Expense feature tests
│   │   ├── approvals/__tests__/          # Approval queue tests
│   │   ├── users/__tests__/             # User management tests
│   │   └── workflow/__tests__/          # Workflow helper tests
│   ├── components/
│   │   ├── common/__tests__/            # Common component tests
│   │   ├── forms/__tests__/             # Form component tests
│   │   ├── tables/__tests__/            # Table component tests
│   │   └── feedback/__tests__/          # StatusBadge, EmptyState, etc.
│   ├── layouts/__tests__/               # Layout component tests
│   └── tests/                           # Shared test infrastructure (see below)
│       ├── setup.ts                     # Jest global setup (MSW, jest-dom matchers)
│       ├── renderWithProviders.tsx      # Custom RTL render with Redux + Router
│       ├── mocks/
│       │   ├── server.ts                # MSW server instance
│       │   ├── handlers/
│       │   │   ├── auth.handlers.ts     # Auth API mock handlers
│       │   │   ├── expenses.handlers.ts # Expense API mock handlers
│       │   │   ├── users.handlers.ts    # User API mock handlers
│       │   │   ├── dashboard.handlers.ts# Dashboard API mock handlers
│       │   │   └── index.ts             # Combined handlers export
│       │   └── data/
│       │       ├── users.ts             # Mock user fixtures
│       │       ├── expenses.ts          # Mock expense fixtures
│       │       └── history.ts           # Mock history fixtures
│       └── e2e/                         # Playwright E2E tests
│           ├── auth.spec.ts
│           ├── expenses.spec.ts
│           ├── workflow.spec.ts
│           └── admin.spec.ts
├── jest.config.ts
└── playwright.config.ts
```

---

## 3. MSW Mock Setup

### 3.1 Server Configuration

```typescript
// tests/mocks/server.ts
import { setupServer } from 'msw/node';
import { handlers } from './handlers';

export const server = setupServer(...handlers);
```

### 3.2 Jest Setup

```typescript
// src/tests/setup.ts
import '@testing-library/jest-dom';
import { server } from './mocks/server';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
```

### 3.3 Custom Render Helper

```typescript
// src/tests/renderWithProviders.tsx
import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../features/auth/authSlice';
import expensesReducer from '../features/expenses/expensesSlice';
import type { RootState } from '../stores/store';

interface RenderOptions {
  preloadedState?: Partial<RootState>;
  route?: string;
}

export function renderWithProviders(
  ui: React.ReactElement,
  { preloadedState = {}, route = '/' }: RenderOptions = {},
) {
  const store = configureStore({
    reducer: { auth: authReducer, expenses: expensesReducer },
    preloadedState: preloadedState as RootState,
  });

  return {
    ...render(
      <Provider store={store}>
        <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
      </Provider>,
    ),
    store,
  };
}
```

### 3.4 Mock Data Fixtures

```typescript
// tests/mocks/data/users.ts
import type { UserDTO } from '../../../src/types/user.types';

export const mockUserJohn: UserDTO = {
  id: 1,
  name: 'John Doe',
  email: 'john@example.com',
  role: 'USER',
  status: 'ACTIVE',
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
};

export const mockAdmin: UserDTO = {
  id: 3,
  name: 'Admin User',
  email: 'admin@example.com',
  role: 'ADMIN',
  status: 'ACTIVE',
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
};
```

### 3.5 Auth Mock Handlers

```typescript
// src/tests/mocks/handlers/auth.handlers.ts
import { http, HttpResponse } from 'msw';
import { mockUserJohn, mockAdmin } from '../data/users';

const BASE = 'http://localhost:3000/api';

export const authHandlers = [
  http.post(`${BASE}/auth/login`, async ({ request }) => {
    const body = await request.json() as { email: string; password: string };

    if (body.email === 'john@example.com' && body.password === 'password123') {
      return HttpResponse.json({
        success: true,
        data: { token: 'mock-jwt-token-user', user: mockUserJohn },
      });
    }

    if (body.email === 'admin@example.com' && body.password === 'admin123') {
      return HttpResponse.json({
        success: true,
        data: { token: 'mock-jwt-token-admin', user: mockAdmin },
      });
    }

    return HttpResponse.json(
      { success: false, error: { code: 'UNAUTHORIZED', message: 'Invalid email or password' } },
      { status: 401 },
    );
  }),

  http.get(`${BASE}/auth/me`, ({ request }) => {
    const auth = request.headers.get('Authorization');
    if (auth === 'Bearer mock-jwt-token-user') {
      return HttpResponse.json({ success: true, data: mockUserJohn });
    }
    if (auth === 'Bearer mock-jwt-token-admin') {
      return HttpResponse.json({ success: true, data: mockAdmin });
    }
    return HttpResponse.json(
      { success: false, error: { code: 'UNAUTHORIZED', message: 'Invalid or expired token' } },
      { status: 401 },
    );
  }),
];
```

### 3.6 Expense Mock Handlers

```typescript
// src/tests/mocks/handlers/expenses.handlers.ts
import { http, HttpResponse } from 'msw';
import { mockExpenses, mockHistoryEntries } from '../data/expenses';

const BASE = 'http://localhost:3000/api';

export const expenseHandlers = [
  http.get(`${BASE}/expenses`, () => {
    return HttpResponse.json({
      success: true,
      data: mockExpenses,
      meta: { page: 1, pageSize: 10, totalCount: mockExpenses.length, totalPages: 1 },
    });
  }),

  http.post(`${BASE}/expenses`, async ({ request }) => {
    const body = await request.json() as Record<string, unknown>;
    return HttpResponse.json({
      success: true,
      data: {
        id: 100,
        ...body,
        employeeId: 1,
        status: 'DRAFT',
        createdBy: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        employee: { id: 1, name: 'John Doe', email: 'john@example.com' },
      },
    }, { status: 201 });
  }),

  http.get(`${BASE}/expenses/:id`, ({ params }) => {
    const expense = mockExpenses.find((e) => e.id === Number(params['id']));
    if (!expense) {
      return HttpResponse.json(
        { success: false, error: { code: 'NOT_FOUND', message: 'Expense not found' } },
        { status: 404 },
      );
    }
    return HttpResponse.json({ success: true, data: expense });
  }),

  http.get(`${BASE}/expenses/:id/history`, ({ params }) => {
    const history = mockHistoryEntries.filter((h) => h.expenseId === Number(params['id']));
    return HttpResponse.json({ success: true, data: history });
  }),

  http.post(`${BASE}/expenses/:id/submit`, ({ params }) => {
    const expense = mockExpenses.find((e) => e.id === Number(params['id']));
    if (!expense) {
      return HttpResponse.json(
        { success: false, error: { code: 'NOT_FOUND', message: 'Expense not found' } },
        { status: 404 },
      );
    }
    const newStatus = expense.amount < 5000 ? 'COMPLETED' : 'APPROVAL_REQUIRED';
    return HttpResponse.json({ success: true, data: { ...expense, status: newStatus } });
  }),

  http.post(`${BASE}/expenses/:id/approve`, ({ params }) => {
    const expense = mockExpenses.find((e) => e.id === Number(params['id']));
    if (!expense) {
      return HttpResponse.json(
        { success: false, error: { code: 'NOT_FOUND', message: 'Expense not found' } },
        { status: 404 },
      );
    }
    return HttpResponse.json({ success: true, data: { ...expense, status: 'COMPLETED' } });
  }),

  http.post(`${BASE}/expenses/:id/reject`, async ({ params, request }) => {
    const body = await request.json() as { comments?: string };
    if (!body.comments) {
      return HttpResponse.json(
        { success: false, error: { code: 'BAD_REQUEST', message: 'Rejection comment is required' } },
        { status: 400 },
      );
    }
    const expense = mockExpenses.find((e) => e.id === Number(params['id']));
    if (!expense) {
      return HttpResponse.json(
        { success: false, error: { code: 'NOT_FOUND', message: 'Expense not found' } },
        { status: 404 },
      );
    }
    return HttpResponse.json({ success: true, data: { ...expense, status: 'REJECTED' } });
  }),

  http.delete(`${BASE}/expenses/:id`, () => {
    return HttpResponse.json({ success: true, data: { message: 'Expense deleted' } });
  }),
];
```

---

## 4. Unit Tests

### 4.1 Authentication

| Test ID | Scenario | Assertion |
|---------|----------|-----------|
| AUTH-U-001 | Login form renders email and password fields | Both inputs are present |
| AUTH-U-002 | Login form shows validation error for empty email | "Invalid email format" error visible |
| AUTH-U-003 | Login form shows validation error for empty password | "Password is required" error visible |
| AUTH-U-004 | Successful login dispatches token and user to store | Redux state has token and user after login |
| AUTH-U-005 | Failed login shows error message | "Invalid email or password" alert visible |
| AUTH-U-006 | Inactive account login shows specific error | "Account is inactive" alert visible |
| AUTH-U-007 | Token saved to localStorage on login | `localStorage.getItem('token')` returns the JWT |
| AUTH-U-008 | Logout clears token and user from state | Redux state has null token and null user |
| AUTH-U-009 | Logout clears token from localStorage | `localStorage.getItem('token')` returns null |

### 4.2 Protected Routes

| Test ID | Scenario | Assertion |
|---------|----------|-----------|
| ROUTE-U-001 | Unauthenticated user accessing `/dashboard` | Redirected to `/login` |
| ROUTE-U-002 | Authenticated user accessing `/dashboard` | Dashboard page renders |
| ROUTE-U-003 | USER accessing `/admin/approvals` | Redirected to `/dashboard` |
| ROUTE-U-004 | ADMIN accessing `/admin/approvals` | Approval queue renders |
| ROUTE-U-005 | Unauthenticated user accessing `/expenses` | Redirected to `/login` |
| ROUTE-U-006 | USER accessing `/admin/users` | Redirected to `/dashboard` |

### 4.3 Expense Form Validation

| Test ID | Scenario | Assertion |
|---------|----------|-----------|
| FORM-U-001 | Submit empty form | All required field errors shown |
| FORM-U-002 | Title exceeds 255 characters | "Title must not exceed 255 characters" error |
| FORM-U-003 | Amount is 0 | "Amount must be greater than zero" error |
| FORM-U-004 | Amount is negative | "Amount must be greater than zero" error |
| FORM-U-005 | Invalid date format | "Date must be in YYYY-MM-DD format" error |
| FORM-U-006 | Priority not selected | "Select a priority" error |
| FORM-U-007 | Valid form submission | Form submits without errors |
| FORM-U-008 | Edit mode pre-fills all fields | All inputs contain the existing expense data |
| FORM-U-009 | Description field is optional | Form submits without description |
| FORM-U-010 | Server-side validation error mapped to field | 400 response `details` shown inline |

### 4.4 Shared Components

| Test ID | Component | Scenario | Assertion |
|---------|-----------|----------|-----------|
| COMP-U-001 | StatusBadge | Renders DRAFT | Grey badge with "Draft" text |
| COMP-U-002 | StatusBadge | Renders COMPLETED | Green badge with "Completed" text |
| COMP-U-003 | StatusBadge | Renders REJECTED | Red badge with "Rejected" text |
| COMP-U-004 | StatusBadge | Renders all 8 statuses | Each renders with correct colour and label |
| COMP-U-005 | PriorityBadge | Renders LOW | Green badge with "Low" |
| COMP-U-006 | PriorityBadge | Renders HIGH | Red badge with "High" |
| COMP-U-007 | CurrencyDisplay | Formats 12500 | Renders "₹12,500.00" |
| COMP-U-008 | CurrencyDisplay | Formats 0 | Renders "₹0.00" |
| COMP-U-009 | Pagination | Shows correct range | "Showing 1-10 of 42" |
| COMP-U-010 | Pagination | Disables previous on page 1 | Previous button is disabled |
| COMP-U-011 | Pagination | Disables next on last page | Next button is disabled |
| COMP-U-012 | Pagination | Page size change triggers callback | `onPageSizeChange` called with new size |
| COMP-U-013 | EmptyState | Renders message and action | Title, description, and action button visible |
| COMP-U-014 | LoadingSkeleton | Table variant renders correct rows | 5 skeleton rows rendered |
| COMP-U-015 | WorkflowTimeline | Renders history entries | All entries displayed in order |
| COMP-U-016 | WorkflowTimeline | Shows comments on entries that have them | Comment text visible |
| COMP-U-017 | WorkflowTimeline | Current status highlighted | Latest entry has filled circle |

### 4.5 Utility Functions

| Test ID | Function | Input | Expected Output |
|---------|----------|-------|----------------|
| UTIL-U-001 | `formatCurrency` | `12500` | `"₹12,500.00"` |
| UTIL-U-002 | `formatCurrency` | `0` | `"₹0.00"` |
| UTIL-U-003 | `formatDate` | `"2026-11-10"` | `"10 Nov 2026"` |
| UTIL-U-004 | `getStatusLabel` | `"APPROVAL_REQUIRED"` | `"Approval Required"` |
| UTIL-U-005 | `getStatusColour` | `"COMPLETED"` | Green colour hex |
| UTIL-U-006 | `getStatusColour` | `"REJECTED"` | Red colour hex |

---

## 5. Integration Tests

### 5.1 Login Flow

| Test ID | Scenario | Steps | Assertion |
|---------|----------|-------|-----------|
| AUTH-I-001 | Successful login | Enter valid credentials, click Login | Redirected to `/dashboard`, user name visible in topbar |
| AUTH-I-002 | Failed login | Enter wrong password, click Login | Error message "Invalid email or password" shown, stays on login |
| AUTH-I-003 | Session persistence | Login, manually call `fetchMe` | User remains authenticated |
| AUTH-I-004 | Logout flow | Click user dropdown, click Logout | Redirected to `/login`, token cleared |

### 5.2 Dashboard

| Test ID | Scenario | Steps | Assertion |
|---------|----------|-------|-----------|
| DASH-I-001 | Stats load correctly | Navigate to dashboard | Total expenses, amount, and pending approvals shown |
| DASH-I-002 | Status chart renders | Navigate to dashboard | Chart renders with all 8 status segments |
| DASH-I-003 | Recent activity renders | Navigate to dashboard | 5 items in recent activity table |
| DASH-I-004 | Dashboard loading state | Delay API response | Skeleton loading shown |
| DASH-I-005 | Dashboard error state | API returns 500 | Error message with retry button |

### 5.3 Expense List

| Test ID | Scenario | Steps | Assertion |
|---------|----------|-------|-----------|
| LIST-I-001 | List renders with data | Navigate to `/expenses` | Table rows match mock data |
| LIST-I-002 | Search filters results | Type "Office" in search | Only matching expenses shown |
| LIST-I-003 | Status filter | Select "DRAFT" from filter | Only DRAFT expenses shown |
| LIST-I-004 | Department filter | Select "Engineering" | Only Engineering expenses shown |
| LIST-I-005 | Sort by amount | Click Amount header | Expenses reordered by amount |
| LIST-I-006 | Sort toggles direction | Click Amount header twice | Sort order changes from desc to asc |
| LIST-I-007 | Pagination changes page | Click page 2 | API called with `page=2` |
| LIST-I-008 | Page size change | Select "25" from size dropdown | API called with `pageSize=25` |
| LIST-I-009 | Empty search results | Search for "nonexistent" | Empty state: "No expenses match your filters" |
| LIST-I-010 | Clear filters | Apply filters, click "Clear filters" | All filters reset, full list shown |
| LIST-I-011 | Row click navigates | Click expense row | Navigated to `/expenses/:id` |
| LIST-I-012 | New Expense button | Click "+ New Expense" | Navigated to `/expenses/new` |
| LIST-I-013 | Loading state | Delay API response | Skeleton table shown |

### 5.4 Create Expense

| Test ID | Scenario | Steps | Assertion |
|---------|----------|-------|-----------|
| CREATE-I-001 | Successful creation | Fill all fields, submit | API called with correct payload, redirected to `/expenses`, toast shown |
| CREATE-I-002 | Validation on empty submit | Click submit without filling | All required field errors shown |
| CREATE-I-003 | Server validation error | Submit with data that triggers 400 | Inline field errors from `details` array shown |
| CREATE-I-004 | Cancel navigates back | Click Cancel | Navigated back to `/expenses` |
| CREATE-I-005 | Amount validation | Enter 0, submit | "Amount must be greater than zero" shown |

### 5.5 Expense Detail

| Test ID | Scenario | Steps | Assertion |
|---------|----------|-------|-----------|
| DETAIL-I-001 | Detail page loads | Navigate to `/expenses/1` | All expense fields displayed correctly |
| DETAIL-I-002 | History timeline renders | Navigate to expense detail | Timeline shows all history entries |
| DETAIL-I-003 | DRAFT shows action buttons | View DRAFT expense as owner | Edit, Submit, Delete buttons visible |
| DETAIL-I-004 | Non-DRAFT hides edit/delete | View COMPLETED expense | Edit and Delete buttons not present |
| DETAIL-I-005 | Submit expense (< 5000) | Click Submit on ₹2,500 expense | Status changes to COMPLETED, timeline updates |
| DETAIL-I-006 | Submit expense (>= 5000) | Click Submit on ₹12,500 expense | Status changes to APPROVAL_REQUIRED |
| DETAIL-I-007 | Delete expense | Click Delete, confirm | Redirected to `/expenses`, toast "Expense deleted" |
| DETAIL-I-008 | 404 expense | Navigate to `/expenses/9999` | "Expense not found" error shown |

### 5.6 Approvals Feature

| Test ID | Scenario | Steps | Assertion |
|---------|----------|-------|-----------|
| ADMIN-I-001 | Approval queue loads | Navigate as ADMIN to `/admin/approvals` | APPROVAL_REQUIRED expenses listed |
| ADMIN-I-002 | Approve expense | Click Approve, confirm in dialog | Expense removed from queue, toast "Expense approved" |
| ADMIN-I-003 | Approve with comment | Add comment in dialog, click Approve | API called with comments |
| ADMIN-I-004 | Reject expense | Click Reject, enter comment, confirm | Expense removed from queue, toast "Expense rejected" |
| ADMIN-I-005 | Reject without comment | Click Reject, leave comment empty, click Reject | Validation error "Rejection comment is required" |
| ADMIN-I-006 | Self-approve blocked | View own expense in queue | Approve/Reject buttons disabled with tooltip |
| ADMIN-I-007 | Empty approval queue | No APPROVAL_REQUIRED expenses | "All caught up!" empty state |

### 5.7 Users Feature

| Test ID | Scenario | Steps | Assertion |
|---------|----------|-------|-----------|
| USER-I-001 | User list loads | Navigate to `/admin/users` | All users listed with badges |
| USER-I-002 | Search users | Type "John" in search | Only John Doe shown |
| USER-I-003 | Filter by role | Select ADMIN | Only admin users shown |
| USER-I-004 | Edit user | Click edit, change role, save | User row updated, toast shown |

---

## 6. End-to-End Tests (Playwright)

### 6.1 Configuration

```typescript
// playwright.config.ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  baseURL: 'http://localhost:5173',
  use: {
    headless: true,
    screenshot: 'only-on-failure',
    trace: 'on-first-retry',
  },
  webServer: [
    {
      command: 'npm run dev',
      port: 5173,
      reuseExistingServer: !process.env.CI,
    },
  ],
});
```

**Note:** E2E tests run against the real backend. Ensure the backend is running with seed data before executing.

### 6.2 Full Workflow E2E

| Test ID | Scenario | Steps | Assertion |
|---------|----------|-------|-----------|
| E2E-001 | Complete auto-approve workflow | 1. Login as USER `john@example.com` 2. Create expense with amount ₹2,000 3. Submit the expense 4. Verify status is COMPLETED 5. Check workflow history shows 4 entries | Expense transitions through DRAFT -> SUBMITTED -> PROCESSING -> APPROVED -> COMPLETED |
| E2E-002 | Complete manual approval workflow | 1. Login as USER `john@example.com` 2. Create expense with amount ₹10,000 3. Submit the expense 4. Verify status is APPROVAL_REQUIRED 5. Logout 6. Login as ADMIN `admin@example.com` 7. Navigate to approval queue 8. Approve the expense 9. Verify status is COMPLETED | Full workflow with admin intervention |
| E2E-003 | Rejection workflow | 1. Login as USER, create + submit ₹10,000 expense 2. Login as ADMIN 3. Reject with comment "Missing receipts" 4. Verify REJECTED status 5. Verify rejection comment in history | Rejection with mandatory comment |
| E2E-004 | Persistence across refresh | 1. Login as USER 2. Create expense 3. Refresh browser 4. Navigate to expense list | Expense still visible after refresh |

### 6.3 Authorization E2E

| Test ID | Scenario | Steps | Assertion |
|---------|----------|-------|-----------|
| E2E-005 | USER cannot access admin pages | 1. Login as USER 2. Navigate to `/admin/approvals` | Redirected to `/dashboard` |
| E2E-006 | USER cannot call approve API | 1. Login as USER 2. Attempt `POST /api/expenses/:id/approve` via fetch | 403 response |
| E2E-007 | Unauthenticated access | 1. Clear all cookies/tokens 2. Navigate to `/dashboard` | Redirected to `/login` |

### 6.4 Search, Filter & Pagination E2E

| Test ID | Scenario | Steps | Assertion |
|---------|----------|-------|-----------|
| E2E-008 | Search expenses | 1. Login 2. Navigate to expense list 3. Type "Office" in search | Only matching expenses shown |
| E2E-009 | Filter by status | 1. Select "DRAFT" from status filter | Only DRAFT expenses shown |
| E2E-010 | Pagination | 1. Create enough expenses to have 2 pages 2. Click next page | Second page of results shown |

### 6.5 Error Handling E2E

| Test ID | Scenario | Steps | Assertion |
|---------|----------|-------|-----------|
| E2E-011 | Invalid login | Enter wrong credentials, click Login | Error message shown, no redirect |
| E2E-012 | 404 page | Navigate to `/nonexistent` | 404 page displayed |

---

## 7. Error Handling Tests

These tests verify the frontend correctly handles all API error responses.

### 7.1 HTTP 401 -- Unauthorized

| Test ID | Scenario | Assertion |
|---------|----------|-----------|
| ERR-001 | Token expired during session | On next API call, user is redirected to `/login` |
| ERR-002 | Manual token deletion | User is redirected to `/login` on next protected page load |
| ERR-003 | Invalid token format | 401 triggers logout and redirect |

### 7.2 HTTP 403 -- Forbidden

| Test ID | Scenario | Assertion |
|---------|----------|-----------|
| ERR-004 | USER calls admin-only endpoint | Toast: "You don't have permission" or "Insufficient permissions" |
| ERR-005 | Admin self-approval attempt | Toast: "Cannot approve your own expense" |
| ERR-006 | USER views another user's expense | Toast: "You can only access your own expenses" |

### 7.3 HTTP 404 -- Not Found

| Test ID | Scenario | Assertion |
|---------|----------|-----------|
| ERR-007 | Expense detail for non-existent ID | "Expense not found" message with back link |
| ERR-008 | User detail for non-existent ID (admin) | "User not found" message |

### 7.4 HTTP 409 -- Conflict

| Test ID | Scenario | Assertion |
|---------|----------|-----------|
| ERR-009 | Edit non-DRAFT expense | Toast: "Expense can only be edited in DRAFT status" |
| ERR-010 | Submit non-DRAFT expense | Toast: "Cannot transition from X to Y" |
| ERR-011 | Approve non-APPROVAL_REQUIRED expense | Toast: "Cannot transition from X to Y" |
| ERR-012 | Delete non-DRAFT expense | Toast: "Expense can only be deleted in DRAFT status" |

### 7.5 HTTP 400 -- Bad Request

| Test ID | Scenario | Assertion |
|---------|----------|-----------|
| ERR-013 | Create expense with missing title | Inline error on title field |
| ERR-014 | Reject without comment | Inline error on comments field |
| ERR-015 | Update user with no fields | Toast: "At least one field must be provided for update" |

### 7.6 HTTP 500 -- Internal Server Error

| Test ID | Scenario | Assertion |
|---------|----------|-----------|
| ERR-016 | Server returns 500 on dashboard load | Error banner: "Something went wrong" with retry button |
| ERR-017 | Server returns 500 on expense list | Error banner with retry button |

### 7.7 Network Errors

| Test ID | Scenario | Assertion |
|---------|----------|-----------|
| ERR-018 | Backend unreachable | Error banner: "Unable to connect to the server" |
| ERR-019 | Request timeout (> 15s) | Error banner: "Request timed out" |

---

## 8. SSE Tests

### 8.1 Unit Tests (Mocked EventSource)

```typescript
// Mock EventSource for unit tests
class MockEventSource {
  url: string;
  listeners: Record<string, Function[]> = {};
  readyState = 1; // OPEN

  constructor(url: string) {
    this.url = url;
  }

  addEventListener(event: string, handler: Function) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(handler);
  }

  dispatchEvent(event: string, data?: unknown) {
    this.listeners[event]?.forEach((h) => h({ data: JSON.stringify(data) }));
  }

  close() {
    this.readyState = 2; // CLOSED
  }
}
```

| Test ID | Scenario | Assertion |
|---------|----------|-----------|
| SSE-U-001 | Hook connects with correct URL | EventSource created with `?token=<jwt>` URL |
| SSE-U-002 | `connected` event received | No error, connection state set |
| SSE-U-003 | `expense_status_change` event dispatches Redux action | `updateExpenseStatus` action dispatched with event data |
| SSE-U-004 | `expense_status_change` triggers toast | Toast notification shown |
| SSE-U-005 | Cleanup on unmount | `EventSource.close()` called |
| SSE-U-006 | No connection when token is null | EventSource not created |

### 8.2 Integration Tests

| Test ID | Scenario | Assertion |
|---------|----------|-----------|
| SSE-I-001 | Status update appears on expense list | Simulate SSE event, verify list row status updates |
| SSE-I-002 | Toast notification on status change | Simulate SSE event, verify toast appears |
| SSE-I-003 | Detail page updates on SSE event | View expense detail, simulate SSE event for that expense, verify status updates |

---

## 9. Accessibility Tests

| Test ID | Component / Page | Scenario | Assertion |
|---------|-----------------|----------|-----------|
| A11Y-001 | Login page | Tab through all elements | Focus order: email -> password -> login button |
| A11Y-002 | Sidebar | Keyboard navigation | All nav items reachable via Tab + Enter |
| A11Y-003 | Data table | Screen reader | `aria-sort` on sortable columns |
| A11Y-004 | StatusBadge | Screen reader | `aria-label="Status: Approved"` announced |
| A11Y-005 | Modal dialogs | Focus trap | Tab stays within modal when open |
| A11Y-006 | Modal dialogs | Escape to close | Pressing Escape closes modal |
| A11Y-007 | Form errors | Screen reader | Error messages linked via `aria-describedby` |
| A11Y-008 | Toast notifications | Screen reader | `role="alert"` triggers announcement |
| A11Y-009 | Loading spinner | Screen reader | `role="progressbar"` with `aria-label` |
| A11Y-010 | All pages | Colour contrast | All text meets WCAG 2.1 AA (4.5:1 ratio) |

---

## 10. Coverage Targets

| Metric | Target | Rationale |
|--------|--------|-----------|
| Line coverage | >= 80% | PRD evaluation rubric allocates 5% to testing |
| Branch coverage | >= 70% | Edge cases in workflow logic and role guards |
| Function coverage | >= 80% | All exported functions should have at least one test |
| Statement coverage | >= 80% | Consistent with backend coverage targets |

### Priority Coverage Areas

| Area | Priority | Minimum Coverage |
|------|----------|-----------------|
| Auth (login, logout, guards) | Critical | 90% |
| Expense form validation | Critical | 90% |
| Workflow actions (submit, approve, reject) | Critical | 85% |
| API service modules | High | 80% |
| Shared components (badges, pagination) | High | 80% |
| Redux slices (reducers, selectors) | High | 85% |
| Dashboard | Medium | 70% |
| Utility functions | Medium | 90% |
| Layout components | Low | 60% |

---

## 11. Test Scripts

Add to `package.json`:

```json
{
  "scripts": {
    "test": "jest",
    "test:watch": "jest --watch",
    "test:coverage": "jest --coverage",
    "test:unit": "jest src/",
    "test:integration": "jest tests/",
    "test:e2e": "playwright test",
    "test:e2e:headed": "playwright test --headed",
    "test:e2e:ui": "playwright test --ui"
  }
}
```

### Jest Configuration

```typescript
// jest.config.ts
import type { Config } from 'jest';

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'jsdom',
  roots: ['<rootDir>/src', '<rootDir>/tests'],
  testMatch: ['**/__tests__/**/*.test.ts(x)?', '**/tests/**/*.test.ts(x)?'],
  setupFilesAfterSetup: ['<rootDir>/tests/setup.ts'],
  setupFilesAfterFramework: ['<rootDir>/src/tests/setup.ts'],
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/main.tsx',
    '!src/vite-env.d.ts',
    '!src/**/*.d.ts',
    '!src/tests/**',
  ],
  coverageDirectory: 'coverage',
  coverageThreshold: {
    global: {
      lines: 80,
      branches: 70,
      functions: 80,
      statements: 80,
    },
  },
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
};

export default config;
```

### CI Pipeline Integration

Tests should run in this order in CI:

1. `npm run lint` -- catch code style issues
2. `npm run test:unit` -- fast feedback on logic
3. `npm run test:integration` -- verify component integration with mocked APIs
4. `npm run build` -- ensure TypeScript compiles
5. `npm run test:e2e` -- full browser tests (requires running backend)
