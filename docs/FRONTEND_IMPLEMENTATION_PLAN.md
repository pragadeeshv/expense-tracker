# Frontend Implementation Plan

> Phase-by-phase build plan for the Expense Management & Approval Platform frontend.
> Total estimated effort: **14 -- 16 hours** across 10 phases.
> References: `FRONTEND_INTEGRATION_GUIDE.md`, `FRONTEND_TECHNICAL_DESIGN.md`, `UI_UX_DESIGN.md`.

---

## Overview

| Phase | Name | Estimate | Dependencies |
|-------|------|----------|-------------|
| 1 | Project Setup | ~1 hour | None |
| 2 | Authentication | ~1.5 hours | Phase 1 |
| 3 | Layout & Navigation | ~1 hour | Phase 2 |
| 4 | Dashboard | ~1.5 hours | Phase 3 |
| 5 | Expense List | ~2 hours | Phase 3 |
| 6 | Create / Edit Expense | ~1.5 hours | Phase 5 |
| 7 | Expense Detail & History | ~1.5 hours | Phase 5 |
| 8 | Admin Workflow | ~1.5 hours | Phase 7 |
| 9 | Real-Time SSE | ~1 hour | Phase 3 |
| 10 | Polish & Testing | ~2 hours | Phases 1-9 |

---

## Phase 1 -- Project Setup

**Goal:** Scaffold the project with all tooling configured and ready to build features.

**Estimate:** ~1 hour

**Deliverables:**

1. **Vite + React + TypeScript scaffold**
   - `npm create vite@latest frontend -- --template react-ts`
   - Verify dev server starts on port 5173

2. **Dependency installation**
   ```
   npm install @mui/material @mui/icons-material @emotion/react @emotion/styled
   npm install react-router-dom @reduxjs/toolkit react-redux
   npm install axios react-hook-form @hookform/resolvers zod
   npm install recharts date-fns notistack
   npm install -D @types/react @types/react-dom
   npm install -D eslint prettier eslint-config-prettier @typescript-eslint/eslint-plugin @typescript-eslint/parser
   npm install -D msw @testing-library/react @testing-library/jest-dom @testing-library/user-event jest ts-jest jest-environment-jsdom
   ```

3. **Folder structure** (as per `FRONTEND_TECHNICAL_DESIGN.md` Section 2)
   ```
   src/
   ├── app/
   ├── assets/
   ├── components/common/
   ├── components/forms/
   ├── components/tables/
   ├── components/feedback/
   ├── layouts/
   ├── features/auth/
   ├── features/dashboard/
   ├── features/expenses/
   ├── features/approvals/
   ├── features/users/
   ├── features/workflow/
   ├── services/
   ├── hooks/
   ├── stores/
   ├── types/
   ├── constants/
   ├── utils/
   ├── config/
   ├── theme/
   └── tests/
   ```

4. **Configuration files**
   - `vite.config.ts` with `@` path alias and dev proxy for `/api`
   - `tsconfig.json` with strict mode, path aliases
   - `.eslintrc.cjs` + `.prettierrc`
   - `.env.example` with `VITE_API_BASE_URL=http://localhost:3000/api`
   - `Dockerfile` for production image
   - `README.md` with setup instructions

5. **Services layer** (`src/services/`)
   - `apiClient.ts` -- Axios instance with `baseURL` from `config/env.ts`, interceptor placeholders
   - `eventService.ts` -- SSE EventSource wrapper stub (wired fully in Phase 9)

6. **Config & Theme** stubs
   - `config/env.ts` -- typed `env.apiBaseUrl` accessor
   - `theme/theme.ts` -- MUI `createTheme` with brand colours from `UI_UX_DESIGN.md`
   - `theme/statusColours.ts` -- status → colour token map

7. **TypeScript types** (`src/types/`)
   - All DTO interfaces from `FRONTEND_INTEGRATION_GUIDE.md` Section 4
   - `api.types.ts`, `user.types.ts`, `expense.types.ts`, `history.types.ts`, `dashboard.types.ts`, `sse.types.ts`

8. **Constants** (`src/constants/`)
   - `departments.ts`, `categories.ts`, `statuses.ts` -- predefined option lists and status metadata

9. **Redux store skeleton** (`src/stores/`)
   - `store.ts` with empty reducer map
   - `hooks.ts` with typed `useAppDispatch` / `useAppSelector`

10. **App entry** (`src/app/`)
    - `App.tsx` -- imports `RouterProvider` and renders
    - `providers.tsx` -- composes Redux `Provider`, MUI `ThemeProvider`, `SnackbarProvider`
    - `router.tsx` -- `createBrowserRouter` with placeholder routes

**Verification:** `npm run dev` starts successfully, `npm run lint` passes, folder structure matches the design.

---

## Phase 2 -- Authentication

**Goal:** Complete login flow with JWT handling, protected routes, and session persistence.

**Estimate:** ~1.5 hours

**Dependencies:** Phase 1

**Deliverables:**

1. **Auth service** (`src/features/auth/authService.ts`)
   - `login(email, password)` -- calls `POST /auth/login` via `apiClient`
   - `getMe()` -- calls `GET /auth/me` via `apiClient`

2. **Auth Redux slice** (`src/features/auth/authSlice.ts`)
   - State: `token`, `user`, `status`, `error`
   - Thunks: `loginThunk`, `fetchMeThunk`
   - Actions: `logout`, `setToken`
   - Token persistence: save to `localStorage` on login, clear on logout
   - Register reducer in `stores/store.ts`

3. **Axios interceptors** (update `src/services/apiClient.ts`)
   - Request: read token from Redux store, attach `Authorization: Bearer` header
   - Response: on 401, dispatch `logout()` and redirect to `/login`

4. **Login page** (`src/features/auth/LoginPage.tsx`)
   - Rendered inside `AuthLayout` (centered card, as per `UI_UX_DESIGN.md` Section 2.4)
   - Email + password inputs with React Hook Form + Zod validation
   - Login button with loading spinner during API call
   - Error alert for invalid credentials / inactive account
   - Redirect to `/dashboard` on success

5. **Route guards**
   - `src/features/auth/ProtectedRoute.tsx` -- redirects to `/login` if not authenticated
   - `src/features/auth/AdminRoute.tsx` -- redirects to `/dashboard` if role is not ADMIN
   - Loading state: full-page spinner while checking `GET /auth/me`

6. **App initialisation** (update `src/App.tsx`)
   - On mount: check `localStorage` for saved token
   - If token exists, dispatch `fetchMeThunk` to validate
   - Show loading spinner until auth status is resolved

7. **`useAuth` hook** (`src/hooks/useAuth.ts`)
   - Convenience hook exposing `user`, `token`, `isAuthenticated`, `isLoading`, `login`, `logout`

**Verification:**
- Login with `john@example.com / password123` succeeds, redirects to dashboard
- Login with invalid credentials shows error message
- Refreshing the page preserves the session (token revalidated)
- Navigating to `/expenses` while logged out redirects to `/login`
- Login with `inactive@example.com / password123` shows "Account is inactive"

---

## Phase 3 -- Layout & Navigation

**Goal:** App shell with sidebar navigation, top bar, and responsive behaviour.

**Estimate:** ~1 hour

**Dependencies:** Phase 2

**Deliverables:**

1. **AuthLayout** (`src/layouts/AuthLayout.tsx`)
   - Centered card wrapper for the login page
   - Full-screen background colour/gradient

2. **DashboardLayout** (`src/layouts/DashboardLayout.tsx`)
   - Composes `Sidebar` + `Header` + main `<Outlet />` area using MUI `Drawer` + `AppBar`
   - Mounts `useExpenseSSE` hook for the SSE connection (see Phase 9)
   - Responsive: full sidebar on desktop, drawer overlay on mobile

3. **Sidebar** (`src/layouts/Sidebar.tsx`)
   - Navigation items from `UI_UX_DESIGN.md` Section 2.3
   - Role-based visibility: ADMIN-only items hidden for USER role
   - Active item highlighting based on current route
   - Collapsible: full (240px) / icon-only (64px) on desktop

4. **Header** (`src/layouts/Header.tsx`)
   - Hamburger menu button on mobile
   - Page title or breadcrumb
   - User avatar + name + role badge
   - Dropdown menu: profile info, logout button
   - SSE connection indicator placeholder (green/red dot, wired in Phase 9)

5. **Router update** (update `src/app/router.tsx`)
   - Login route wrapped in `AuthLayout`
   - All protected routes nested inside `ProtectedRoute` → `DashboardLayout`
   - Admin routes nested inside `AdminRoute` → `<Outlet />`
   - Add all route definitions from `FRONTEND_TECHNICAL_DESIGN.md` Section 3

**Verification:**
- Sidebar shows correct items for USER vs ADMIN
- Navigation between pages works, active item highlights correctly
- Sidebar collapses/expands on desktop
- Mobile: sidebar opens as drawer overlay
- Logout button clears session and redirects to login

---

## Phase 4 -- Dashboard

**Goal:** Dashboard page with live statistics, charts, and recent activity.

**Estimate:** ~1.5 hours

**Dependencies:** Phase 3

**Deliverables:**

1. **Dashboard service** (`src/features/dashboard/dashboardService.ts`)
   - `getStats()` -- `GET /dashboard/stats` via `apiClient`

2. **Dashboard page** (`src/features/dashboard/DashboardPage.tsx`)
   - Fetches stats on mount
   - Handles loading, error, and empty states

3. **Stats cards** (`src/features/dashboard/components/StatsCards.tsx`)
   - Three cards in a row: Total Expenses, Total Amount (₹ formatted), Pending Approvals
   - Pending Approvals card links to `/admin/approvals` for ADMIN
   - Skeleton loading state (3 skeleton cards)

4. **Status chart** (`src/features/dashboard/components/StatusChart.tsx`)
   - Doughnut chart (Recharts `PieChart`) showing expense counts by status
   - All 8 statuses with colours from `UI_UX_DESIGN.md` Section 5.1
   - Legend with status labels and counts
   - Skeleton placeholder during load

5. **Department chart** (`src/features/dashboard/components/DepartmentChart.tsx`)
   - Horizontal bar chart from `byDepartment` data
   - Skeleton placeholder during load

6. **Recent activity table** (`src/features/dashboard/components/RecentActivity.tsx`)
   - Compact table: title, amount, status badge, date
   - 5 items max (from `recentActivity` array)
   - Each row clickable, navigates to expense detail
   - Empty state if no data

**Verification:**
- Dashboard loads and shows correct counts matching the seed data
- Charts render all statuses (even those with count 0)
- Skeleton loading shows during fetch
- Error state renders if API fails
- USER sees only their own stats; ADMIN sees aggregate

---

## Phase 5 -- Expense List

**Goal:** Full-featured expense list with search, filters, sorting, and pagination.

**Estimate:** ~2 hours

**Dependencies:** Phase 3

**Deliverables:**

1. **Expenses service** (`src/features/expenses/expensesService.ts`)
   - `list(params)` -- `GET /expenses` with query params via `apiClient`
   - (Also stub `create`, `getById`, `update`, `remove`, `submit`, `approve`, `reject`, `getHistory` for later phases)

2. **Expenses Redux slice** (`src/features/expenses/expensesSlice.ts`)
   - State: `items`, `meta`, `filters` (search, status, department, startDate, endDate), `sortBy`, `sortOrder`, `status` (loading/idle/error), `error`
   - Thunk: `fetchExpenses` -- calls API with current filters, sort, and pagination
   - Reducers: `setFilters`, `setSort`, `setPage`, `updateExpenseStatus` (for SSE)

3. **Filter bar** (`src/features/expenses/components/FilterBar.tsx`)
   - Search input (debounced 300ms)
   - Status dropdown (All + 8 status options)
   - Department dropdown (populated from known values or free text)
   - Date range: start date + end date pickers
   - "Clear filters" button (shown when any filter is active)

4. **Expense table** (`src/features/expenses/components/ExpenseTable.tsx`)
   - Generic `DataTable` component with sortable column headers
   - Columns as per `UI_UX_DESIGN.md` Section 3.3
   - Sort indicator (arrow icon) on active column
   - Row click navigates to `/expenses/:id`
   - StatusBadge and PriorityBadge rendering
   - Currency formatting for amount
   - Date formatting for expenseDate

5. **Pagination controls** (`src/components/common/Pagination.tsx`)
   - Page number buttons, previous/next arrows
   - Page size selector (10, 25, 50)
   - "Showing X-Y of Z" text
   - Wired to Redux pagination state

6. **Expense list page** (`src/features/expenses/ExpenseListPage.tsx`)
   - Composes FilterBar + ExpenseTable + Pagination
   - "New Expense" button in page header
   - Dispatches `fetchExpenses` on mount and when filters/sort/page change
   - Loading skeleton (5 rows)
   - Empty states: no data vs no matching results
   - Error state with retry button

7. **Shared components** (created as needed)
   - `StatusBadge`, `PriorityBadge` → `src/components/feedback/`
   - `CurrencyDisplay`, `DateDisplay` → `src/components/common/`
   - `DataTable`, `SortableHeader` → `src/components/tables/`
   - `EmptyState`, `LoadingSkeleton` → `src/components/feedback/`
   - `useDebounce` hook → `src/hooks/useDebounce.ts`
   - Workflow status helpers → `src/features/workflow/workflowHelpers.ts`

8. **Responsive table** (card layout for mobile)
   - `< sm` breakpoint: switch to stacked cards (as per `UI_UX_DESIGN.md` Section 7.3)
   - Column visibility by breakpoint (as per `UI_UX_DESIGN.md` Section 7.4)

**Verification:**
- Expense list loads with seed data
- Search filters results in real-time (debounced)
- Status and department filters work correctly
- Date range filter narrows results
- Clicking column header toggles sort
- Pagination navigates between pages, page size change works
- USER sees only own expenses; ADMIN sees all
- Empty state shows when no results match
- Loading skeleton shows during fetch

---

## Phase 6 -- Create / Edit Expense

**Goal:** Expense creation form and edit capability for DRAFT expenses.

**Estimate:** ~1.5 hours

**Dependencies:** Phase 5

**Deliverables:**

1. **Expense form page** (`src/features/expenses/ExpenseFormPage.tsx`)
   - Accepts `mode` prop: `"create"` or `"edit"`
   - Create mode: empty form, `POST /expenses` on submit
   - Edit mode: fetches expense by ID, pre-fills form, `PATCH /expenses/:id` on submit
   - Edit mode: only accessible if expense is in DRAFT status (redirect otherwise)

2. **Form implementation** (using React Hook Form + Zod)
   - Schema: `createExpenseFormSchema` from `FRONTEND_TECHNICAL_DESIGN.md` Section 8
   - Fields: title, department (select/autocomplete), category (select/autocomplete), amount (number), expense date (date picker), priority (radio group), description (textarea)
   - Required field indicators (asterisk)
   - Inline validation errors below each field
   - Server-side validation error mapping (400 response `details` array)

3. **Department and category options**
   - Sourced from `src/constants/departments.ts` and `src/constants/categories.ts`
   - Pre-defined lists: Engineering, Sales, HR, Marketing, Finance (departments); Travel, Software, Supplies, Food, Training, Equipment, Other (categories)
   - Allow custom values via autocomplete with freeSolo

4. **Form actions**
   - "Save as Draft" button: submits the form
   - "Cancel" button: navigates back to expense list
   - Loading state: button disabled + spinner during API call
   - Success: redirect to `/expenses` with success toast

5. **Route wiring**
   - `/expenses/new` -- `<ExpenseFormPage mode="create" />`
   - `/expenses/:id/edit` -- `<ExpenseFormPage mode="edit" />`

**Verification:**
- Create form validates all required fields (empty submit shows errors)
- Amount must be > 0 (validation error on 0 or negative)
- Expense date must be a valid date
- Successful creation shows toast and redirects to list
- New expense appears in the list with DRAFT status
- Edit pre-fills all fields from existing DRAFT expense
- Editing a non-DRAFT expense redirects with error message
- Cancel navigates back without saving

---

## Phase 7 -- Expense Detail & History

**Goal:** Expense detail page with all information, action buttons, and workflow timeline.

**Estimate:** ~1.5 hours

**Dependencies:** Phase 5

**Deliverables:**

1. **Expense detail page** (`src/features/expenses/ExpenseDetailPage.tsx`)
   - Fetches expense by ID: `GET /expenses/:id`
   - Fetches history: `GET /expenses/:id/history`
   - Two-column layout on desktop; stacked on mobile
   - Left: expense information panel
   - Right: workflow timeline

2. **Expense info panel**
   - All fields displayed in a structured card:
     - Title, department, category (text)
     - Amount (₹ formatted)
     - Expense date (formatted)
     - Priority (PriorityBadge)
     - Status (StatusBadge, prominent)
     - Description (expandable if long)
     - Employee name and email
     - Created / updated timestamps
   - Loading skeleton matching the layout shape

3. **Workflow timeline** (`src/features/expenses/components/WorkflowTimeline.tsx`)
   - Vertical timeline using MUI `Timeline` or custom component
   - Each entry shows:
     - Status badge (colour-coded circle)
     - Action label (e.g. "Submitted", "Auto Approved")
     - Timestamp (formatted relative or absolute)
     - Performer name and role
     - Comments (if any, shown as indented quote)
   - Current/latest entry highlighted (filled circle, bolder)
   - Earlier entries: outlined circles, muted text

4. **Action buttons** (contextual based on status and role)
   - DRAFT + owner: "Edit" (navigate to edit page), "Submit" (API call), "Delete" (confirm dialog)
   - DRAFT + admin (not owner): "Edit", "Submit", "Delete"
   - APPROVAL_REQUIRED + admin (not owner): "Approve" (dialog), "Reject" (dialog)
   - Other states: no action buttons (read-only)

5. **Submit action**
   - Confirm dialog: "Submit this expense for processing?"
   - Calls `POST /expenses/:id/submit`
   - On success: refresh expense data and history, show toast
   - Toast message adapts: "Expense auto-approved and completed" (< 5000) vs "Expense submitted for approval" (>= 5000)

6. **Delete action**
   - Confirm dialog: "Are you sure you want to delete this expense? This cannot be undone."
   - Calls `DELETE /expenses/:id`
   - On success: redirect to `/expenses` with success toast

**Verification:**
- Detail page shows all expense fields correctly
- Timeline renders all history entries in chronological order
- Action buttons appear only in correct states
- Submit action changes status and refreshes the page
- Expense < 5000: submit -> status becomes COMPLETED
- Expense >= 5000: submit -> status becomes APPROVAL_REQUIRED
- Delete removes the expense and redirects to list
- 404 expense shows error state with back link

---

## Phase 8 -- Admin Workflow

**Goal:** Admin approval queue page and user management page.

**Estimate:** ~1.5 hours

**Dependencies:** Phase 7

**Deliverables:**

1. **Approval queue page** (`src/features/approvals/ApprovalQueuePage.tsx`)
   - Fetches expenses with `status=APPROVAL_REQUIRED` via `expensesService`
   - Table showing: title, employee, department, amount, date, actions
   - Count badge in page header: "(N pending)"
   - Empty state: "All caught up! No expenses awaiting approval."

2. **Approve dialog** (`src/features/approvals/components/ApproveDialog.tsx`)
   - Shows expense title and amount
   - Optional comment text field
   - "Approve" button calls `POST /expenses/:id/approve`
   - Loading state during API call
   - On success: remove row from queue, show success toast
   - On error (403 self-approval): show error message

3. **Reject dialog** (`src/features/approvals/components/RejectDialog.tsx`)
   - Shows expense title and amount
   - Required comment text field (Zod validation: min 1 char)
   - "Reject" button calls `POST /expenses/:id/reject`
   - Loading state during API call
   - On success: remove row from queue, show success toast
   - On error (400 missing comment): show inline validation error

4. **Self-action prevention**
   - For expenses where `employeeId === currentUser.id`:
   - Approve / Reject buttons disabled
   - Tooltip: "Cannot approve/reject your own expense"
   - Guard logic shared from `src/features/workflow/workflowHelpers.ts`

5. **User management page** (`src/features/users/UserManagementPage.tsx`)
   - Service: `src/features/users/usersService.ts` calling `GET /users`
   - Table: ID, name, email, role (RoleBadge), status (chip), actions
   - Search input, role filter dropdown, status filter dropdown
   - Pagination controls

6. **User edit dialog** (`src/features/users/components/UserEditDialog.tsx`)
   - Fields: name, role (select: USER/ADMIN), status (select: ACTIVE/INACTIVE)
   - Calls `PATCH /users/:id`
   - Zod validation: at least one field must change
   - On success: refresh row in table, show success toast

7. **Route protection**
   - Both pages wrapped in `AdminRoute` (`src/features/auth/AdminRoute.tsx`) -- non-admin users redirected to dashboard

**Verification:**
- Approval queue shows only APPROVAL_REQUIRED expenses
- Approve action transitions expense to COMPLETED
- Reject action requires a comment and transitions to REJECTED
- Self-owned expenses have disabled approve/reject buttons
- User list shows all users with correct badges
- User edit dialog updates name/role/status
- Non-admin user navigating to `/admin/*` is redirected

---

## Phase 9 -- Real-Time SSE

**Goal:** Live status updates via Server-Sent Events, integrated with Redux and toast notifications.

**Estimate:** ~1 hour

**Dependencies:** Phase 3 (mounts in `DashboardLayout`)

**Deliverables:**

1. **Event service** (complete `src/services/eventService.ts`)
   - `connectSSE(token, onEvent, onError)` -- creates and returns an EventSource
   - `disconnectSSE(es)` -- closes the EventSource cleanly
   - Centralises the EventSource URL construction from `config/env.ts`

2. **SSE hook** (`src/hooks/useExpenseSSE.ts`)
   - Implementation from `FRONTEND_TECHNICAL_DESIGN.md` Section 9
   - Uses `eventService.connectSSE` / `eventService.disconnectSSE`
   - Listens for `connected` and `expense_status_change` events
   - Handles `onerror` -- logs reconnect attempt (EventSource auto-reconnects natively)
   - Cleans up on unmount (calls `disconnectSSE`)

3. **Redux integration**
   - On `expense_status_change` event: dispatch `updateExpenseStatus` action
   - `expensesSlice.ts`: handle `updateExpenseStatus` by updating the matching expense in the cached list (if present)
   - If the user is on the detail page for the affected expense, the status updates live

4. **Toast notifications**
   - On status change event: show toast notification via `notistack`
   - Message format: `"Expense #<id> status changed to <newStatus>"`
   - Toast colour matches the new status (success for COMPLETED, warning for APPROVAL_REQUIRED, error for REJECTED)

5. **Connection indicator** (update `src/layouts/Header.tsx`)
   - Green dot: SSE connected
   - Red dot: SSE disconnected / error
   - Tooltip: "Real-time updates active" / "Real-time updates disconnected"

6. **Mount in DashboardLayout**
   - Call `useExpenseSSE()` in `src/layouts/DashboardLayout.tsx`
   - Only active when user is authenticated (token exists in Redux store)

**Verification:**
- Login and open expense list in one tab
- In another tab (or Postman), submit an expense via API
- First tab receives real-time update: toast notification + list refresh
- SSE indicator shows green when connected
- Closing / reopening the browser tab reconnects automatically
- Logging out disconnects the SSE stream

---

## Phase 10 -- Polish & Testing

**Goal:** Error boundaries, accessibility, responsive fixes, and baseline test suite.

**Estimate:** ~2 hours

**Dependencies:** Phases 1 -- 9

**Deliverables:**

1. **Error boundary** (`src/components/feedback/ErrorBoundary.tsx`)
   - Catches render errors
   - Shows fallback UI: "Something went wrong" + "Try again" button
   - Wraps the entire router in `App.tsx`

2. **404 page** (`src/features/NotFoundPage.tsx`)
   - Illustration or icon
   - "Page not found" message
   - "Go to Dashboard" button
   - Mounted as `*` catch-all route

3. **Loading skeletons audit**
   - Verify every data-fetching page has proper skeleton loading
   - Replace any remaining full-page spinners with layout-matching skeletons

4. **Accessibility pass**
   - Tab navigation through all interactive elements
   - `aria-label` on icons and badges
   - Form `<label>` associations
   - Modal focus trapping
   - Colour contrast check (WCAG 2.1 AA)

5. **Responsive audit**
   - Test all pages at xs, sm, md, lg breakpoints
   - Fix any layout overflow or misalignment
   - Verify sidebar drawer on mobile
   - Verify table -> card layout switch on mobile

6. **Unit tests** (baseline, expanded in `FRONTEND_TEST_PLAN.md`)
   - Auth: login form validation, submit handler, token storage
   - Components: StatusBadge, PriorityBadge, CurrencyDisplay, Pagination
   - Utility functions: format helpers, status mappings

7. **Integration tests** (baseline)
   - Login flow with MSW mock
   - Expense list rendering with mock data
   - Create expense form submission

8. **Final cleanup**
   - Remove console.log statements
   - Verify all env variables documented in `.env.example`
   - Lint and format entire codebase
   - Update `README.md` with frontend setup instructions

**Verification:**
- Error boundary catches a forced error and shows fallback
- 404 page renders for unknown routes
- All pages pass accessibility audit (Lighthouse > 90)
- Responsive layout works across breakpoints
- All baseline tests pass: `npm test`
- `npm run lint` passes with no errors
- `npm run build` succeeds with no TypeScript errors

---

## Dependency Graph

```
Phase 1 (Setup)
  │
  v
Phase 2 (Auth)
  │
  v
Phase 3 (Layout & Nav)
  │
  ├──────────────┬──────────────┐
  v              v              v
Phase 4        Phase 5        Phase 9
(Dashboard)    (Expense List)  (SSE)
               │
         ┌─────┴─────┐
         v            v
       Phase 6      Phase 7
       (Create/     (Detail &
        Edit)        History)
                      │
                      v
                    Phase 8
                    (Admin
                     Workflow)
                      │
                      v
                   Phase 10
                   (Polish &
                    Testing)
```

---

## Risk Mitigation

| Risk | Mitigation |
|------|-----------|
| Backend not running during frontend dev | Use MSW to mock all API endpoints; add mock handlers early in Phase 1 |
| SSE EventSource lacks auth header support | Backend already supports `?token=` query param; documented in integration guide |
| MUI bundle size too large | Tree-shake imports (`@mui/material/Button` not `@mui/material`), verify with `npx vite-bundle-visualizer` |
| Prisma Decimal serialisation | Backend already serialises to `number`; frontend receives plain floats |
| Date timezone mismatches | Backend returns ISO strings; use `date-fns` for consistent local formatting |
| Concurrent state updates from SSE + user actions | Redux Toolkit ensures serialised updates; optimistic UI can be added later |
