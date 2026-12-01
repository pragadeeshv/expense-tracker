# UI/UX Design

> Screen layouts, navigation, design system, and component specifications for the
> Expense Management & Approval Platform frontend.

---

## Table of Contents

1. [Design System](#1-design-system)
2. [Layout & Navigation](#2-layout--navigation)
3. [Screen Inventory](#3-screen-inventory)
4. [Component Library](#4-component-library)
5. [Status & Priority Visual Language](#5-status--priority-visual-language)
6. [Loading, Empty & Error States](#6-loading-empty--error-states)
7. [Responsive Design](#7-responsive-design)
8. [Accessibility](#8-accessibility)

---

## 1. Design System

### 1.1 Colour Palette

#### Brand Colours

| Token | Hex | Usage |
|-------|-----|-------|
| `primary.main` | `#1976D2` | Buttons, links, active nav items |
| `primary.light` | `#42A5F5` | Hover states, secondary accents |
| `primary.dark` | `#1565C0` | Active / pressed states |
| `secondary.main` | `#9C27B0` | Accent elements, charts |

#### Semantic Colours

| Token | Hex | Usage |
|-------|-----|-------|
| `success` | `#2E7D32` | Approved, Completed statuses, success toasts |
| `warning` | `#ED6C02` | Approval Required, Submitted statuses, warning toasts |
| `error` | `#D32F2F` | Rejected, Failed statuses, error toasts, form errors |
| `info` | `#0288D1` | Processing status, informational toasts |

#### Neutrals

| Token | Hex | Usage |
|-------|-----|-------|
| `background.default` | `#F5F5F5` | Page background |
| `background.paper` | `#FFFFFF` | Cards, modals, table rows |
| `text.primary` | `#212121` | Body text, headings |
| `text.secondary` | `#757575` | Captions, helper text, timestamps |
| `divider` | `#E0E0E0` | Borders, separators |

### 1.2 Typography

Using the MUI default system font stack (`Roboto` or system-native).

| Element | Size | Weight | Line Height |
|---------|------|--------|-------------|
| H1 (Page Title) | 28px / 1.75rem | 600 | 1.3 |
| H2 (Section Title) | 22px / 1.375rem | 600 | 1.3 |
| H3 (Card Title) | 18px / 1.125rem | 500 | 1.4 |
| Body 1 | 16px / 1rem | 400 | 1.5 |
| Body 2 | 14px / 0.875rem | 400 | 1.5 |
| Caption | 12px / 0.75rem | 400 | 1.4 |
| Button | 14px / 0.875rem | 500 | 1.75 |

### 1.3 Spacing Scale

Base unit: **8px**. All spacing uses multiples of 8:

| Token | Value | Usage |
|-------|-------|-------|
| `xs` | 4px | Inline icon gaps |
| `sm` | 8px | Tight padding, chip padding |
| `md` | 16px | Card padding, form field gaps |
| `lg` | 24px | Section gaps |
| `xl` | 32px | Page margins |
| `xxl` | 48px | Major section separators |

### 1.4 Border Radius

| Token | Value | Usage |
|-------|-------|-------|
| `small` | 4px | Buttons, inputs, chips |
| `medium` | 8px | Cards, modals |
| `large` | 12px | Containers, feature cards |
| `full` | 50% | Avatars, circular icons |

### 1.5 Elevation (Shadows)

| Level | Usage |
|-------|-------|
| 0 | Flat elements (table rows, inline items) |
| 1 | Cards, paper surfaces |
| 2 | Dropdowns, popovers |
| 4 | Modals, dialogs |
| 8 | Sidebar on mobile overlay |

---

## 2. Layout & Navigation

### 2.1 App Shell

The authenticated application uses a sidebar layout:

```
┌─────────────────────────────────────────────────────────────┐
│  TopBar (64px)                                [Avatar] [v]  │
├──────────┬──────────────────────────────────────────────────┤
│          │                                                  │
│ Sidebar  │  Page Content Area                               │
│ (240px)  │  ┌────────────────────────────────────────────┐  │
│          │  │  Page Header (title + actions)              │  │
│ [Logo]   │  ├────────────────────────────────────────────┤  │
│          │  │                                            │  │
│ Dashboard│  │  Page Body                                 │  │
│ Expenses │  │  (scrollable)                              │  │
│          │  │                                            │  │
│ ─────── │  │                                            │  │
│ ADMIN    │  │                                            │  │
│ Approvals│  │                                            │  │
│ Users    │  │                                            │  │
│          │  └────────────────────────────────────────────┘  │
│          │                                                  │
│ [Logout] │                                                  │
└──────────┴──────────────────────────────────────────────────┘
```

### 2.2 TopBar

- Height: 64px
- Contents: Hamburger menu (mobile), breadcrumb or page title, user avatar + name dropdown
- User dropdown: Profile info (name, role badge), Logout action
- Real-time connection indicator (green dot when SSE connected)

### 2.3 Sidebar Navigation

| Menu Item | Icon | Route | Visible To |
|-----------|------|-------|------------|
| Dashboard | `DashboardOutlined` | `/dashboard` | ALL |
| Expenses | `ReceiptLongOutlined` | `/expenses` | ALL |
| -- | Divider | -- | ADMIN only |
| Approval Queue | `CheckCircleOutlined` | `/admin/approvals` | ADMIN only |
| User Management | `PeopleOutlined` | `/admin/users` | ADMIN only |

- Active item: highlighted background + primary colour icon
- Collapsible on desktop (icon-only mode at 64px width)
- Mobile: drawer overlay triggered by hamburger icon

### 2.4 Login Page Layout

No sidebar or topbar. Centered card on a coloured or gradient background:

```
┌──────────────────────────────────────┐
│                                      │
│          ┌────────────────┐          │
│          │   [App Logo]   │          │
│          │                │          │
│          │  Email Input   │          │
│          │  Password Input│          │
│          │                │          │
│          │  [Login Button]│          │
│          │                │          │
│          │  Error Message │          │
│          └────────────────┘          │
│                                      │
└──────────────────────────────────────┘
```

---

## 3. Screen Inventory

### 3.1 Login Page

**Route:** `/login`

**Purpose:** Authenticate users with email and password.

**Elements:**
- App logo / title
- Email input (text, required, email format)
- Password input (password type, required, show/hide toggle)
- Login button (full width, primary)
- Error alert (shown above button on failure, red banner)
- Loading state: button shows spinner and is disabled during API call

**Validation:**
- Email: required, valid email format
- Password: required, minimum 1 character
- Server errors: "Invalid email or password", "Account is inactive"

---

### 3.2 Dashboard

**Route:** `/dashboard`

**Purpose:** At-a-glance statistics and recent activity.

**Layout:**

```
┌─────────────────────────────────────────────────┐
│  Dashboard                                      │
├─────────┬─────────┬─────────┬──────────────────┤
│ Total   │ Total   │ Pending │  Quick Actions   │
│ Expenses│ Amount  │ Approvals│  [+ New Expense] │
│   42    │ ₹1,25K  │    8    │                  │
├─────────┴─────────┴─────────┴──────────────────┤
│                                                 │
│  Expense by Status (Bar or Doughnut Chart)      │
│  ┌─────────────────────────────────────────┐    │
│  │  [Chart: all 8 statuses with counts]    │    │
│  └─────────────────────────────────────────┘    │
│                                                 │
├─────────────────────────────────────────────────┤
│                                                 │
│  By Department (Horizontal Bar Chart)           │
│                                                 │
├─────────────────────────────────────────────────┤
│                                                 │
│  Recent Activity (last 5 expenses)              │
│  ┌─────────────────────────────────────────┐    │
│  │  Title  │  Amount  │  Status  │  Date   │    │
│  │─────────┼──────────┼──────────┼─────────│    │
│  │  ...    │  ₹X,XXX  │ [Badge]  │ Nov 30  │    │
│  └─────────────────────────────────────────┘    │
│                                                 │
└─────────────────────────────────────────────────┘
```

**Data Source:** `GET /dashboard/stats`

**Key Decisions:**
- Summary cards at top: Total Expenses (count), Total Amount (formatted), Pending Approvals (count, highlighted for ADMIN)
- Status chart: doughnut or bar chart using all 8 statuses from `byStatus`
- Department chart: horizontal bar chart from `byDepartment`
- Recent activity: compact table showing the 5 most recently updated expenses
- Pending Approvals card links to `/admin/approvals` for ADMIN users

---

### 3.3 Expense List

**Route:** `/expenses`

**Purpose:** Browse, search, filter, sort, and paginate expenses.

**Layout:**

```
┌─────────────────────────────────────────────────┐
│  Expenses                       [+ New Expense] │
├─────────────────────────────────────────────────┤
│  [Search...______]  [Status v]  [Department v]  │
│  [Start Date]  [End Date]                       │
├────┬──────────┬──────────┬────────┬──────┬──────┤
│ ID │  Title ▼ │ Employee │ Dept   │Amount│Status│
│────┼──────────┼──────────┼────────┼──────┼──────│
│  1 │ Office.. │ John Doe │ Eng    │₹2500 │DRAFT │
│  2 │ Client.. │ John Doe │ Eng    │₹12.5K│DRAFT │
│  3 │ Softwa.. │ Jane S.  │ Sales  │₹4999 │SUBM. │
│────┴──────────┴──────────┴────────┴──────┴──────│
│  Showing 1-3 of 5          < 1 2 >  [10 v]/page│
└─────────────────────────────────────────────────┘
```

**Features:**
- **Search bar**: debounced (300ms), searches title + description server-side
- **Status filter**: dropdown with all 8 statuses + "All" option
- **Department filter**: dropdown populated from known departments (or free text)
- **Date range filter**: start date and end date pickers
- **Sortable columns**: click column header to toggle sort (created_at, amount, title, status)
- **Sort indicator**: arrow icon on active sort column
- **Pagination**: page number buttons, previous/next arrows, page size selector (10, 25, 50)
- **Row click**: navigates to `/expenses/:id`
- **"New Expense" button**: navigates to `/expenses/new`

**Table Columns:**

| Column | Field | Sortable | Notes |
|--------|-------|----------|-------|
| ID | `id` | No | Compact width |
| Title | `title` | Yes | Truncate with ellipsis at ~40 chars |
| Employee | `employee.name` | No | Hidden on mobile |
| Department | `department` | No | Hidden on small screens |
| Category | `category` | No | Hidden on small screens |
| Amount | `amount` | Yes | Right-aligned, currency formatted (₹) |
| Status | `status` | Yes | StatusBadge component |
| Priority | `priority` | No | PriorityBadge component, hidden on mobile |
| Date | `expenseDate` | No | Formatted as "DD MMM YYYY" |
| Actions | -- | No | View / Edit (if DRAFT) / Delete (if DRAFT) |

---

### 3.4 Create / Edit Expense

**Route:** `/expenses/new` (create) or `/expenses/:id/edit` (edit)

**Purpose:** Form to create a new expense or edit a DRAFT expense.

**Layout:**

```
┌─────────────────────────────────────────────────┐
│  Create New Expense                             │
│  (or: Edit Expense #42)                         │
├─────────────────────────────────────────────────┤
│                                                 │
│  Title *            [________________________]  │
│                                                 │
│  Department *       [_________ v]               │
│  Category *         [_________ v]               │
│                                                 │
│  Amount (₹) *       [____________]              │
│  Expense Date *     [__/__/____] [calendar]     │
│                                                 │
│  Priority *         ( ) Low  (o) Medium  ( ) High│
│                                                 │
│  Description        [________________________]  │
│                     [________________________]  │
│                     [________________________]  │
│                                                 │
│  [Cancel]                        [Save as Draft]│
└─────────────────────────────────────────────────┘
```

**Form Fields:**

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| Title | Text input | Yes | 1-255 chars |
| Department | Select / Autocomplete | Yes | 1-100 chars |
| Category | Select / Autocomplete | Yes | 1-100 chars |
| Amount | Number input | Yes | > 0 |
| Expense Date | Date picker | Yes | Valid date, YYYY-MM-DD |
| Priority | Radio group or Select | Yes | LOW, MEDIUM, HIGH |
| Description | Textarea | No | Free text |

**Behaviour:**
- Create: saves as DRAFT, redirects to expense list with success toast
- Edit: pre-fills form with existing data, only available for DRAFT expenses
- Cancel: navigates back without saving
- Inline validation errors shown below each field
- Server-side validation errors mapped to fields on 400 response

---

### 3.5 Expense Detail

**Route:** `/expenses/:id`

**Purpose:** View all expense information, current status, and workflow history.

**Layout:**

```
┌─────────────────────────────────────────────────┐
│  Expense #1 - Office Supplies                   │
│  Status: [DRAFT Badge]                          │
│                                        [Actions]│
├──────────────────────┬──────────────────────────┤
│  Expense Information │  Workflow Timeline        │
│  ──────────────────  │  ────────────────         │
│  Title: Office Sup.  │                           │
│  Department: Eng.    │  o CREATED                │
│  Category: Supplies  │  │ Nov 1, 2026 10:00 AM   │
│  Amount: ₹2,500.00   │  │ by John Doe            │
│  Date: 01 Nov 2026   │  │                        │
│  Priority: [LOW]     │  o SUBMITTED              │
│  Description: ...    │  │ Nov 2, 2026 11:30 AM   │
│                      │  │ by John Doe            │
│  Employee: John Doe  │  │                        │
│  Created: Nov 1      │  o PROCESSING             │
│  Updated: Nov 2      │  │ Nov 2, 2026 11:30 AM   │
│                      │  │ by System              │
│                      │  │                        │
│                      │  ● APPROVAL_REQUIRED      │
│                      │    Nov 2, 2026 11:30 AM   │
│                      │    by System              │
│                      │    "Approval required..."  │
└──────────────────────┴──────────────────────────┘
```

**Action Buttons (contextual):**

| Status | Role | Available Actions |
|--------|------|------------------|
| DRAFT | Owner | Edit, Submit, Delete |
| DRAFT | Admin (not owner) | Edit, Submit, Delete |
| APPROVAL_REQUIRED | Admin (not owner) | Approve, Reject |
| Other terminal states | Any | (no actions) |

**Workflow Timeline:**
- Vertical timeline from `GET /expenses/:id/history`
- Each entry shows: status badge, timestamp, performer name, comments (if any)
- Current/latest status highlighted with a filled circle
- Past statuses shown with outlined circles
- Comments shown in an indented quote block

---

### 3.6 Admin Approval Queue

**Route:** `/admin/approvals`

**Purpose:** Admin views all expenses awaiting approval and can approve/reject them.

**Layout:**

```
┌─────────────────────────────────────────────────┐
│  Approval Queue                    (8 pending)  │
├────┬──────────┬──────────┬────────┬─────────────┤
│ ID │  Title   │ Employee │ Amount │  Actions    │
│────┼──────────┼──────────┼────────┼─────────────│
│  4 │ Team Di..│ Jane S.  │ ₹8,750│ [Approve]   │
│    │          │          │        │ [Reject]    │
└────┴──────────┴──────────┴────────┴─────────────┘
```

**Features:**
- Pre-filtered list: `GET /expenses?status=APPROVAL_REQUIRED`
- Approve button: opens confirmation dialog with optional comment field
- Reject button: opens dialog with **required** comment field
- Self-owned expenses: approve/reject buttons disabled with tooltip "Cannot approve/reject your own expense"
- After action: row removed from queue, success toast shown

**Approve Dialog:**

```
┌────────────────────────────────┐
│  Approve Expense               │
│                                │
│  "Team Dinner" - ₹8,750       │
│  Submitted by: Jane Smith      │
│                                │
│  Comment (optional)            │
│  [________________________]    │
│                                │
│  [Cancel]        [Approve]     │
└────────────────────────────────┘
```

**Reject Dialog:**

```
┌────────────────────────────────┐
│  Reject Expense                │
│                                │
│  "Team Dinner" - ₹8,750       │
│  Submitted by: Jane Smith      │
│                                │
│  Reason (required) *           │
│  [________________________]    │
│  [________________________]    │
│                                │
│  [Cancel]          [Reject]    │
└────────────────────────────────┘
```

---

### 3.7 Admin User Management

**Route:** `/admin/users`

**Purpose:** Admin views and manages all users.

**Layout:**

```
┌─────────────────────────────────────────────────┐
│  User Management                                │
├─────────────────────────────────────────────────┤
│  [Search...______]  [Role v]  [Status v]        │
├────┬────────────┬────────────────┬──────┬───────┤
│ ID │  Name      │  Email         │ Role │Status │
│────┼────────────┼────────────────┼──────┼───────│
│  1 │ John Doe   │ john@exam..    │ USER │ACTIVE │
│  2 │ Jane Smith │ jane@exam..    │ USER │ACTIVE │
│  3 │ Admin User │ admin@exa..    │ ADMIN│ACTIVE │
│────┴────────────┴────────────────┴──────┴───────│
│  Showing 1-3 of 4          < 1 >    [10 v]/page│
└─────────────────────────────────────────────────┘
```

**Features:**
- Paginated user list from `GET /users`
- Search by name or email
- Filter by role (USER / ADMIN) and status (ACTIVE / INACTIVE)
- Edit button: opens dialog to update name, role, or status
- Role badge: styled chip (USER = default, ADMIN = primary)
- Status badge: ACTIVE = green chip, INACTIVE = grey chip

---

### 3.8 Not Found (404) Page

**Route:** `*` (catch-all)

**Layout:** Centered content with illustration or icon, "Page not found" message, and "Go to Dashboard" button.

---

## 4. Component Library

### 4.1 Shared Components

| Component | Props | Description |
|-----------|-------|-------------|
| `StatusBadge` | `status: ExpenseStatus` | Coloured chip/badge for expense status |
| `PriorityBadge` | `priority: ExpensePriority` | Styled chip for LOW / MEDIUM / HIGH |
| `RoleBadge` | `role: UserRole` | Styled chip for USER / ADMIN |
| `CurrencyDisplay` | `amount: number` | Formats as "₹12,500.00" |
| `DateDisplay` | `date: string, format?: string` | Formats ISO date string |
| `DataTable` | `columns, data, sortBy, sortOrder, onSort, loading` | Generic sortable table with loading skeleton |
| `Pagination` | `meta: PaginationMeta, onPageChange, onPageSizeChange` | Page controls with size selector |
| `FilterBar` | `filters, onFilterChange` | Horizontal bar with search + filter dropdowns |
| `EmptyState` | `icon, title, description, action?` | Shown when a list has no results |
| `LoadingSpinner` | `size?, message?` | Centered spinner with optional message |
| `LoadingSkeleton` | `variant: 'table' \| 'card' \| 'detail'` | Animated placeholder matching the layout shape |
| `ConfirmDialog` | `title, message, onConfirm, onCancel, variant` | Reusable confirmation modal |
| `PageHeader` | `title, subtitle?, actions?` | Page title bar with optional action buttons |

### 4.2 Feature Components

| Component | Feature | Description |
|-----------|---------|-------------|
| `WorkflowTimeline` | Expense Detail | Vertical timeline from history entries |
| `StatsCard` | Dashboard | Summary metric card with icon, value, and label |
| `StatusChart` | Dashboard | Doughnut or bar chart for expense status distribution |
| `DepartmentChart` | Dashboard | Horizontal bar chart for department distribution |
| `RecentActivityTable` | Dashboard | Compact table of 5 most recent expenses |
| `ExpenseForm` | Create/Edit | React Hook Form with all expense fields |
| `ApproveDialog` | Admin | Approval confirmation with optional comment |
| `RejectDialog` | Admin | Rejection with required comment |
| `UserEditDialog` | Admin | Update name, role, status |
| `SSEIndicator` | TopBar | Green/red dot showing real-time connection status |

---

## 5. Status & Priority Visual Language

### 5.1 Expense Status Colours

| Status | Background | Text Colour | Icon | Semantic |
|--------|-----------|-------------|------|----------|
| `DRAFT` | `#E0E0E0` (grey-300) | `#616161` (grey-700) | `EditOutlined` | Neutral |
| `SUBMITTED` | `#FFF3E0` (orange-50) | `#E65100` (orange-900) | `SendOutlined` | Warning |
| `PROCESSING` | `#E3F2FD` (blue-50) | `#1565C0` (blue-800) | `HourglassEmptyOutlined` | Info |
| `APPROVAL_REQUIRED` | `#FFF8E1` (amber-50) | `#F57F17` (amber-900) | `PendingOutlined` | Warning |
| `APPROVED` | `#E8F5E9` (green-50) | `#2E7D32` (green-800) | `CheckCircleOutlined` | Success |
| `REJECTED` | `#FFEBEE` (red-50) | `#C62828` (red-800) | `CancelOutlined` | Error |
| `COMPLETED` | `#E8F5E9` (green-50) | `#1B5E20` (green-900) | `TaskAltOutlined` | Success |
| `FAILED` | `#FFEBEE` (red-50) | `#B71C1C` (red-900) | `ErrorOutlined` | Error |

### 5.2 Human-Readable Status Labels

| Status | Display Label |
|--------|--------------|
| `DRAFT` | Draft |
| `SUBMITTED` | Submitted |
| `PROCESSING` | Processing |
| `APPROVAL_REQUIRED` | Approval Required |
| `APPROVED` | Approved |
| `REJECTED` | Rejected |
| `COMPLETED` | Completed |
| `FAILED` | Failed |

### 5.3 Priority Colours

| Priority | Background | Text Colour | Description |
|----------|-----------|-------------|-------------|
| `LOW` | `#E8F5E9` (green-50) | `#2E7D32` (green-800) | Low urgency |
| `MEDIUM` | `#FFF3E0` (orange-50) | `#E65100` (orange-900) | Normal urgency |
| `HIGH` | `#FFEBEE` (red-50) | `#C62828` (red-800) | High urgency |

### 5.4 User Status Colours

| Status | Background | Text Colour |
|--------|-----------|-------------|
| `ACTIVE` | `#E8F5E9` | `#2E7D32` |
| `INACTIVE` | `#EEEEEE` | `#616161` |

---

## 6. Loading, Empty & Error States

Every screen that fetches data must handle three states beyond the happy path.

### 6.1 Loading States

| Screen | Loading Treatment |
|--------|------------------|
| Dashboard | Skeleton cards (3) + skeleton chart + skeleton table rows |
| Expense List | Skeleton table (5 rows) with shimmer animation |
| Expense Detail | Skeleton: left info panel + right timeline |
| Approval Queue | Skeleton table (3 rows) |
| User Management | Skeleton table (5 rows) |
| Create/Edit Form | (No loading needed -- form renders immediately) |

Pattern: use MUI `Skeleton` components matching the final layout shape. Never show a full-page spinner for in-page data.

### 6.2 Empty States

| Screen | Condition | Illustration | Message | Action |
|--------|-----------|-------------|---------|--------|
| Expense List | No expenses exist | Empty folder icon | "No expenses yet" | "Create your first expense" button |
| Expense List | No results match filters | Search icon | "No expenses match your filters" | "Clear filters" button |
| Approval Queue | No pending approvals | Checkmark icon | "All caught up! No expenses awaiting approval." | -- |
| User Management | No users match search | Search icon | "No users found" | "Clear search" link |
| Dashboard | No data | Chart icon | "No expense data available" | "Create an expense" link |

### 6.3 Error States

| Trigger | Treatment |
|---------|-----------|
| Network failure (no response) | Full-width error banner: "Unable to connect to the server. Check your connection and try again." + Retry button |
| API 500 | Toast: "Something went wrong. Please try again." |
| API 403 on page load | Redirect to dashboard with toast: "You don't have permission to access that page." |
| API 404 (expense not found) | Inline message: "Expense not found" + "Back to expenses" link |
| API 409 (workflow conflict) | Toast: "This expense can no longer be modified in its current state." |
| API 400 (form validation) | Inline field errors mapped from `details` array |
| SSE disconnect | TopBar indicator turns red; auto-reconnect is handled by EventSource |

---

## 7. Responsive Design

### 7.1 Breakpoints

Using MUI default breakpoints:

| Breakpoint | Min Width | Description |
|------------|-----------|-------------|
| `xs` | 0px | Mobile portrait |
| `sm` | 600px | Mobile landscape / small tablet |
| `md` | 900px | Tablet |
| `lg` | 1200px | Desktop |
| `xl` | 1536px | Large desktop |

### 7.2 Layout Adaptation

| Breakpoint | Sidebar | Table | Cards | Actions |
|------------|---------|-------|-------|---------|
| `xs` - `sm` | Hidden (hamburger drawer) | Card list (stacked) | Full width, single column | Icon buttons only |
| `md` | Icon-only sidebar (64px) | Table with fewer columns | 2-column grid | Text + icon buttons |
| `lg` + | Full sidebar (240px) | Full table | 3-column grid | Full action bar |

### 7.3 Table Responsive Strategy

On mobile (`< 600px`), the expense list switches from a table to a card-based layout:

```
┌──────────────────────────┐
│  Office Supplies         │
│  ₹2,500  •  Engineering  │
│  [DRAFT]   01 Nov 2026   │
│                   [View >]│
└──────────────────────────┘
┌──────────────────────────┐
│  Client Meeting Travel   │
│  ₹12,500  •  Engineering  │
│  [DRAFT]   05 Nov 2026   │
│                   [View >]│
└──────────────────────────┘
```

### 7.4 Column Visibility by Breakpoint

| Column | xs | sm | md | lg+ |
|--------|----|----|----|----|
| ID | Hidden | Hidden | Visible | Visible |
| Title | Visible | Visible | Visible | Visible |
| Employee | Hidden | Hidden | Visible | Visible |
| Department | Hidden | Hidden | Hidden | Visible |
| Category | Hidden | Hidden | Hidden | Visible |
| Amount | Visible | Visible | Visible | Visible |
| Status | Visible | Visible | Visible | Visible |
| Priority | Hidden | Hidden | Hidden | Visible |
| Date | Hidden | Visible | Visible | Visible |
| Actions | Icon | Icon | Text | Text |

---

## 8. Accessibility

### 8.1 Requirements

- All interactive elements must be keyboard-navigable (tab order)
- All images and icons must have `aria-label` or `alt` text
- Form fields must have associated `<label>` elements
- Status badges must convey meaning beyond colour (icon + text)
- Toast notifications must use `role="alert"` for screen readers
- Modals must trap focus and restore on close
- Colour contrast ratios must meet WCAG 2.1 AA (minimum 4.5:1 for text)
- Tables must use proper `<th>` with `scope` attributes

### 8.2 Keyboard Shortcuts

| Action | Shortcut | Context |
|--------|----------|---------|
| Focus search | `/` | Expense list page |
| Close modal | `Escape` | Any open modal |
| Submit form | `Enter` (in last field) or `Ctrl+Enter` | Form pages |
| Navigate table rows | `Arrow Up/Down` | Focus within table |

### 8.3 ARIA Patterns

- Sidebar navigation: `role="navigation"`, `aria-label="Main navigation"`
- Data table: `role="table"` with `aria-sort` on sortable columns
- Status badges: `role="status"`, `aria-label="Status: Approved"`
- Loading spinners: `role="progressbar"`, `aria-label="Loading"`
- Error alerts: `role="alert"` for screen reader announcement
