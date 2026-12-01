# Frontend Technical Design

> React architecture and technical decisions for the Expense Management & Approval Platform.
> All API shapes, routes, and business rules referenced here align with the
> `expense-tracker-api` backend as documented in `FRONTEND_INTEGRATION_GUIDE.md`.

---

## Table of Contents

1. [Technology Stack](#1-technology-stack)
2. [Project Structure](#2-project-structure)
3. [Routing Architecture](#3-routing-architecture)
4. [Authentication Architecture](#4-authentication-architecture)
5. [State Management](#5-state-management)
6. [API Layer](#6-api-layer)
7. [TypeScript Type System](#7-typescript-type-system)
8. [Form Strategy](#8-form-strategy)
9. [Real-Time SSE Integration](#9-real-time-sse-integration)
10. [Error Handling Strategy](#10-error-handling-strategy)
11. [Performance Considerations](#11-performance-considerations)
12. [Environment Configuration](#12-environment-configuration)

---

## 1. Technology Stack

| Concern | Library | Version | Justification |
|---------|---------|---------|---------------|
| UI Framework | React | 18+ | PRD requirement, component-based architecture |
| Language | TypeScript | 5.x | PRD requirement, end-to-end type safety with backend DTOs |
| Build Tool | Vite | 5.x | Fast HMR, native TS support, PRD-recommended |
| Routing | React Router | v6 | Declarative nested routing, loader/action patterns |
| State Management | Redux Toolkit | 2.x | Predictable global state for auth, cached lists, SSE events |
| HTTP Client | Axios | 1.x | Interceptors for auth/error handling, typed request/response |
| UI Components | Material UI (MUI) | 5.x | Production-grade component library, theming, accessibility |
| Charts | Recharts | 2.x | React-native SVG charts, composable, lightweight |
| Forms | React Hook Form | 7.x | Performant uncontrolled forms, minimal re-renders |
| Form Validation | Zod + @hookform/resolvers | 3.x | Same schema language as backend, shared validation logic |
| Date Handling | date-fns | 3.x | Lightweight, tree-shakable, no global mutation |
| Testing | Jest + React Testing Library | -- | PRD requirement |
| API Mocking | MSW | 2.x | Service worker-based mocking for tests and dev |
| E2E Testing | Playwright | -- | Optional, PRD-preferred |
| Linting | ESLint + Prettier | -- | Consistent code style |

---

## 2. Project Structure

```
frontend/
├── public/
├── src/
│   ├── app/
│   │   ├── App.tsx                 # Root component with router + providers
│   │   ├── router.tsx              # createBrowserRouter definitions + route guards
│   │   └── providers.tsx           # Redux Provider, ThemeProvider, SnackbarProvider
│   │
│   ├── assets/                     # Static assets (images, icons, fonts)
│   │
│   ├── components/                 # Shared / reusable UI components
│   │   ├── common/                 # Button, Input, Select, Modal, Pagination, etc.
│   │   ├── forms/                  # FormField, DatePicker, AmountInput, PrioritySelect
│   │   ├── tables/                 # DataTable, SortableHeader, TableSkeleton
│   │   └── feedback/               # StatusBadge, PriorityBadge, EmptyState, LoadingSpinner, ErrorBoundary, Toast
│   │
│   ├── layouts/
│   │   ├── AuthLayout.tsx          # Centered card layout for /login
│   │   ├── DashboardLayout.tsx     # AppShell with sidebar + main content area
│   │   ├── Sidebar.tsx             # Role-based nav links + collapse behaviour
│   │   └── Header.tsx              # TopBar: breadcrumb, user dropdown, SSE indicator
│   │
│   ├── features/                   # Feature-scoped modules (co-located logic)
│   │   ├── auth/
│   │   │   ├── LoginPage.tsx
│   │   │   ├── ProtectedRoute.tsx  # Auth guard component
│   │   │   ├── AdminRoute.tsx      # ADMIN role guard component
│   │   │   └── authSlice.ts        # Redux slice: token, user, status
│   │   │
│   │   ├── dashboard/
│   │   │   ├── DashboardPage.tsx
│   │   │   └── components/         # StatsCards, StatusChart, DepartmentChart, RecentActivity
│   │   │
│   │   ├── expenses/
│   │   │   ├── ExpenseListPage.tsx
│   │   │   ├── ExpenseDetailPage.tsx
│   │   │   ├── ExpenseFormPage.tsx  # Create + Edit mode (mode prop)
│   │   │   ├── expensesSlice.ts    # Redux slice: items, filters, sort, pagination
│   │   │   └── components/         # ExpenseTable, FilterBar, WorkflowTimeline, ActionButtons
│   │   │
│   │   ├── approvals/
│   │   │   ├── ApprovalQueuePage.tsx
│   │   │   └── components/         # ApprovalTable, ApproveDialog, RejectDialog
│   │   │
│   │   ├── users/
│   │   │   ├── UserManagementPage.tsx
│   │   │   └── components/         # UserTable, UserEditDialog
│   │   │
│   │   └── workflow/
│   │       └── workflowHelpers.ts  # Status transition guards, label/colour maps
│   │
│   ├── services/
│   │   ├── apiClient.ts            # Axios instance with request/response interceptors
│   │   └── eventService.ts         # SSE EventSource wrapper + reconnect logic
│   │
│   ├── hooks/                      # Shared custom hooks
│   │   ├── useAuth.ts              # Convenience hook for auth state
│   │   ├── useExpenseSSE.ts        # SSE subscription hook (uses eventService)
│   │   ├── usePagination.ts        # Pagination state management
│   │   └── useDebounce.ts          # Debounce for search inputs
│   │
│   ├── stores/                     # Redux store configuration
│   │   ├── store.ts                # configureStore with all slice reducers
│   │   └── hooks.ts                # Typed useAppDispatch / useAppSelector
│   │
│   ├── types/                      # Shared TypeScript types (mirror backend DTOs)
│   │   ├── api.types.ts            # ApiResponse, PaginatedResponse, ApiErrorResponse
│   │   ├── user.types.ts           # UserDTO, UserRole, UserStatus
│   │   ├── expense.types.ts        # ExpenseDTO, ExpenseStatus, ExpensePriority
│   │   ├── history.types.ts        # HistoryEntryDTO
│   │   ├── dashboard.types.ts      # DashboardStats
│   │   └── sse.types.ts            # ExpenseStatusChangeEvent
│   │
│   ├── constants/                  # App-wide constant values
│   │   ├── departments.ts          # Predefined department options
│   │   ├── categories.ts           # Predefined category options
│   │   └── statuses.ts             # EXPENSE_STATUSES array + status metadata
│   │
│   ├── utils/                      # Pure utility functions
│   │   ├── format.ts               # formatCurrency, formatDate
│   │   └── errors.ts               # extractErrorMessage, isApiError
│   │
│   ├── config/                     # Runtime configuration
│   │   └── env.ts                  # Typed env variable accessors (VITE_API_BASE_URL)
│   │
│   ├── theme/                      # MUI theme customisation
│   │   ├── theme.ts                # createTheme with palette, typography, components
│   │   └── statusColours.ts        # Status → colour token mapping
│   │
│   ├── tests/                      # Test infrastructure
│   │   ├── setup.ts                # Jest global setup (MSW, jest-dom matchers)
│   │   ├── renderWithProviders.tsx # Custom RTL render with Redux + Router
│   │   └── mocks/
│   │       ├── server.ts           # MSW server instance
│   │       ├── handlers/           # Per-domain MSW request handlers
│   │       └── data/               # Mock fixture objects (users, expenses, history)
│   │
│   └── main.tsx                    # Vite entry point
│
├── .env.example
├── package.json
├── tsconfig.json
├── vite.config.ts
├── Dockerfile
└── README.md
```

### Design Principles

- **Feature-first organisation**: each domain feature (`auth`, `dashboard`, `expenses`, `approvals`, `users`, `workflow`) is a self-contained folder with its page components, Redux slice, and sub-components.
- **Shared components** live in `components/` (subdivided into `common/`, `forms/`, `tables/`, `feedback/`) and must not import from `features/`.
- **Services layer** (`services/`) is isolated — pages and hooks never construct Axios calls directly; all HTTP goes through `apiClient.ts` service functions and all SSE through `eventService.ts`.
- **Layouts** (`layouts/`) handle structural chrome (sidebar, header, auth wrapper) separately from business features.
- **Stores** (`stores/`) wires together all Redux slices; feature slices live co-located in their feature folder.
- **Config** (`config/`) centralises env variable access; no raw `import.meta.env` calls scattered across the codebase.
- **Theme** (`theme/`) is the single source of truth for MUI customisation and status colour tokens.
- **Tests** (`tests/`) contains all shared test infrastructure (MSW server, render helpers, fixtures); feature-specific tests live co-located in `__tests__/` folders inside each feature.
- **Types** mirror backend DTOs exactly to maintain contract alignment.

---

## 3. Routing Architecture

### Route Tree

```
/                           → Redirect to /dashboard (if authenticated) or /login
/login                      → LoginPage (public)
/dashboard                  → DashboardPage (protected, USER + ADMIN)
/expenses                   → ExpenseListPage (protected, USER + ADMIN)
/expenses/new               → ExpenseFormPage (create mode, protected)
/expenses/:id               → ExpenseDetailPage (protected)
/expenses/:id/edit          → ExpenseFormPage (edit mode, protected, DRAFT only)
/admin/approvals            → ApprovalQueuePage (protected, ADMIN only)
/admin/users                → UserManagementPage (protected, ADMIN only)
*                           → NotFoundPage (404)
```

### Route Guard Components

```tsx
// ProtectedRoute -- requires authentication
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) return <FullPageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;

  return <>{children}</>;
}

// AdminRoute -- requires ADMIN role
function AdminRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();

  if (user?.role !== 'ADMIN') return <Navigate to="/dashboard" replace />;

  return <>{children}</>;
}
```

### Router Configuration

```tsx
// app/router.tsx
const router = createBrowserRouter([
  {
    path: '/login',
    element: (
      <AuthLayout>
        <LoginPage />
      </AuthLayout>
    ),
  },
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <DashboardLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: 'dashboard', element: <DashboardPage /> },
      { path: 'expenses', element: <ExpenseListPage /> },
      { path: 'expenses/new', element: <ExpenseFormPage mode="create" /> },
      { path: 'expenses/:id', element: <ExpenseDetailPage /> },
      { path: 'expenses/:id/edit', element: <ExpenseFormPage mode="edit" /> },
      {
        path: 'admin',
        element: <AdminRoute><Outlet /></AdminRoute>,
        children: [
          { path: 'approvals', element: <ApprovalQueuePage /> },
          { path: 'users', element: <UserManagementPage /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
```

---

## 4. Authentication Architecture

### State Shape

```typescript
interface AuthState {
  token: string | null;
  user: UserDTO | null;
  status: 'idle' | 'loading' | 'authenticated' | 'unauthenticated';
  error: string | null;
}
```

### Auth Slice (Redux Toolkit)

```typescript
// features/auth/authSlice.ts

const initialState: AuthState = {
  token: null,
  user: null,
  status: 'idle',
  error: null,
};

export const loginThunk = createAsyncThunk('auth/login', async (
  credentials: { email: string; password: string },
  { rejectWithValue }
) => {
  try {
    const response = await authApi.login(credentials);
    return response.data; // { token, user }
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const fetchMeThunk = createAsyncThunk('auth/fetchMe', async (
  _,
  { rejectWithValue }
) => {
  try {
    const response = await authApi.getMe();
    return response.data; // UserDTO
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});
```

### Token Lifecycle

1. **Login**: Store token in Redux state. Optionally persist to `localStorage` for session survival across refreshes.
2. **App mount**: Check `localStorage` for a saved token. If present, set it in Redux and call `GET /auth/me` to validate.
3. **401 response**: Axios interceptor clears the token from both Redux and `localStorage`, then redirects to `/login`.
4. **Logout**: Clear token, clear user, redirect to `/login`.

### Security Considerations

- Never store JWT in a cookie accessible to JavaScript if `httpOnly` is not available.
- The Axios interceptor should handle token refresh gracefully (the backend currently uses a fixed 24h expiry with no refresh endpoint).
- The `authenticate` middleware on the backend also checks `user.status === 'ACTIVE'`, so deactivated users are automatically logged out on their next API call.

---

## 5. State Management

### Redux Toolkit Store

```typescript
// stores/store.ts
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../features/auth/authSlice';
import expensesReducer from '../features/expenses/expensesSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    expenses: expensesReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
```

### Typed Hooks

```typescript
// stores/hooks.ts
import { useDispatch, useSelector } from 'react-redux';
import type { RootState, AppDispatch } from './store';

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
```

### State Slices

| Slice | Responsibility | Key Fields |
|-------|---------------|------------|
| `auth` | Authentication state, current user | `token`, `user`, `status`, `error` |
| `expenses` | Expense list cache, filters, pagination | `items`, `filters`, `sortBy`, `sortOrder`, `pagination`, `status` |

### What Goes Where

| Data | Location | Reason |
|------|----------|--------|
| Auth token + user | Redux (`auth` slice) | Global, needed by API layer and many components |
| Expense list + filters | Redux (`expenses` slice) | Shared between list page and SSE updates |
| Dashboard stats | Component-local (`useState` / React Query) | Only used on one page, not shared |
| Form state | React Hook Form (local) | Ephemeral, not needed outside the form |
| SSE connection | Custom hook (`useExpenseSSE`) | Lifecycle tied to `DashboardLayout` mount |
| UI state (modals, toasts) | Component-local or context | Ephemeral, presentation-only |

---

## 6. API Layer

### Axios Client

```typescript
// services/apiClient.ts
import axios from 'axios';
import type { AxiosError } from 'axios';
import type { ApiErrorResponse } from '../types/api.types';
import { store } from '../stores/store';
import { logout } from '../features/auth/authSlice';
import { env } from '../config/env';

const apiClient = axios.create({
  baseURL: env.apiBaseUrl,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

// Attach JWT to every request
apiClient.interceptors.request.use((config) => {
  const token = store.getState().auth.token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 globally
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorResponse>) => {
    if (error.response?.status === 401) {
      store.dispatch(logout());
    }
    return Promise.reject(error);
  },
);

export default apiClient;
```

### Service Modules

Each feature module exposes typed functions that call `apiClient`. Service files live alongside the feature or as named exports from `services/`:

```typescript
// features/expenses/expensesService.ts
import apiClient from '../../services/apiClient';
import type { ApiResponse, PaginatedResponse } from '../../types/api.types';
import type { ExpenseDTO } from '../../types/expense.types';
import type { HistoryEntryDTO } from '../../types/history.types';

export interface CreateExpensePayload {
  title: string;
  department: string;
  category: string;
  amount: number;
  expenseDate: string;
  description?: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
}

export interface ExpenseListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  department?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  startDate?: string;
  endDate?: string;
}

export const expensesApi = {
  create: (data: CreateExpensePayload) =>
    apiClient.post<ApiResponse<ExpenseDTO>>('/expenses', data),

  list: (params: ExpenseListParams) =>
    apiClient.get<PaginatedResponse<ExpenseDTO>>('/expenses', { params }),

  getById: (id: number) =>
    apiClient.get<ApiResponse<ExpenseDTO>>(`/expenses/${id}`),

  update: (id: number, data: Partial<CreateExpensePayload>) =>
    apiClient.patch<ApiResponse<ExpenseDTO>>(`/expenses/${id}`, data),

  remove: (id: number) =>
    apiClient.delete<ApiResponse<{ message: string }>>(`/expenses/${id}`),

  submit: (id: number) =>
    apiClient.post<ApiResponse<ExpenseDTO>>(`/expenses/${id}/submit`),

  approve: (id: number, comments?: string) =>
    apiClient.post<ApiResponse<ExpenseDTO>>(`/expenses/${id}/approve`, { comments }),

  reject: (id: number, comments: string) =>
    apiClient.post<ApiResponse<ExpenseDTO>>(`/expenses/${id}/reject`, { comments }),

  getHistory: (id: number) =>
    apiClient.get<ApiResponse<HistoryEntryDTO[]>>(`/expenses/${id}/history`),
};
```

Similar service files: `features/auth/authService.ts`, `features/users/usersService.ts`, `features/dashboard/dashboardService.ts`.

---

## 7. TypeScript Type System

### Principle: Mirror Backend DTOs

The types in `src/types/` are a 1:1 mapping of the backend DTOs documented in `FRONTEND_INTEGRATION_GUIDE.md`. This ensures the frontend and backend speak the exact same language.

### Type Files

| File | Contents |
|------|----------|
| `api.types.ts` | `ApiResponse<T>`, `PaginatedResponse<T>`, `ApiErrorResponse`, `PaginationMeta` |
| `user.types.ts` | `UserDTO`, `UserRole`, `UserStatus` |
| `expense.types.ts` | `ExpenseDTO`, `ExpenseStatus`, `ExpensePriority`, `CreateExpensePayload`, `UpdateExpensePayload` |
| `history.types.ts` | `HistoryEntryDTO` |
| `dashboard.types.ts` | `DashboardStats`, `RecentActivityItem` |
| `sse.types.ts` | `ExpenseStatusChangeEvent` |

### Enum Strategy

Use string literal unions (not TypeScript `enum`) to match the backend contract and ensure JSON compatibility:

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

Companion `const` arrays for iteration and exhaustive checks:

```typescript
const EXPENSE_STATUSES = [
  'DRAFT', 'SUBMITTED', 'PROCESSING', 'APPROVAL_REQUIRED',
  'APPROVED', 'REJECTED', 'COMPLETED', 'FAILED',
] as const satisfies readonly ExpenseStatus[];
```

---

## 8. Form Strategy

### React Hook Form + Zod

All forms use React Hook Form with `@hookform/resolvers/zod` for validation. Zod schemas on the frontend mirror the backend's Zod schemas to ensure consistent validation.

### Create Expense Form Schema

```typescript
import { z } from 'zod';

export const createExpenseFormSchema = z.object({
  title: z.string().min(1, 'Title is required').max(255, 'Title must not exceed 255 characters'),
  department: z.string().min(1, 'Department is required').max(100),
  category: z.string().min(1, 'Category is required').max(100),
  amount: z.coerce.number().positive('Amount must be greater than zero'),
  expenseDate: z.string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
    .refine((d) => !isNaN(new Date(d).getTime()), 'Invalid date'),
  description: z.string().optional().default(''),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH'], {
    errorMap: () => ({ message: 'Select a priority' }),
  }),
});

export type CreateExpenseFormValues = z.infer<typeof createExpenseFormSchema>;
```

### Form Component Pattern

```tsx
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

function ExpenseForm({ mode, initialData }: Props) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<CreateExpenseFormValues>({
    resolver: zodResolver(createExpenseFormSchema),
    defaultValues: initialData,
  });

  const onSubmit = async (data: CreateExpenseFormValues) => {
    if (mode === 'create') {
      await expensesApi.create(data);
    } else {
      await expensesApi.update(expenseId, data);
    }
    navigate('/expenses');
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      {/* fields with error display */}
    </form>
  );
}
```

### Reject Expense Form Schema

```typescript
export const rejectExpenseSchema = z.object({
  comments: z.string().min(1, 'Rejection comment is required'),
});
```

---

## 9. Real-Time SSE Integration

### Custom Hook: `useExpenseSSE`

```typescript
// hooks/useExpenseSSE.ts
import { useEffect, useRef } from 'react';
import { useAppSelector, useAppDispatch } from '../stores/hooks';
import { connectSSE, disconnectSSE } from '../services/eventService';
import type { ExpenseStatusChangeEvent } from '../types/sse.types';

export function useExpenseSSE(onStatusChange?: (event: ExpenseStatusChangeEvent) => void) {
  const token = useAppSelector((state) => state.auth.token);
  const dispatch = useAppDispatch();
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!token) return;

    const { apiBaseUrl } = env;
    const url = `${apiBaseUrl}/events/stream?token=${token}`;
    const es = new EventSource(url);
    eventSourceRef.current = es;

    es.addEventListener('connected', () => {
      // Connection established
    });

    es.addEventListener('expense_status_change', (e: MessageEvent) => {
      const data: ExpenseStatusChangeEvent = JSON.parse(e.data);
      // Dispatch to Redux to update cached expense lists
      dispatch(updateExpenseStatus(data));
      // Show toast notification
      onStatusChange?.(data);
    });

    es.onerror = () => {
      // EventSource auto-reconnects; log for debugging
      console.warn('SSE connection interrupted, reconnecting...');
    };

    return () => {
      es.close();
      eventSourceRef.current = null;
    };
  }, [token, dispatch, onStatusChange]);
}
```

### Where to Mount

The `useExpenseSSE` hook is mounted in `DashboardLayout` (`layouts/DashboardLayout.tsx`) — the layout wrapper for all authenticated routes — so the SSE connection stays alive for the entire authenticated session and is torn down cleanly on logout.

### Redux Integration

When an `expense_status_change` event arrives:

1. Update the matching expense in the `expenses` slice (if present in the cached list).
2. Show a toast notification with the new status.
3. If the user is on the expense detail page for that expense, update the displayed status.

---

## 10. Error Handling Strategy

### Three Layers

| Layer | Mechanism | Handles |
|-------|-----------|---------|
| **Global** | Axios response interceptor | 401 (auto-logout), network errors |
| **Page-level** | React Error Boundary | Render crashes, unexpected JS errors |
| **Component-level** | Try/catch in async handlers + toast | API errors (400, 403, 404, 409), form validation |

### Error Boundary

Wrap the router in an error boundary that shows a "Something went wrong" fallback:

```tsx
<ErrorBoundary fallback={<ErrorFallback />}>
  <RouterProvider router={router} />
</ErrorBoundary>
```

### Toast Notifications

Use a toast library (MUI `Snackbar` or `notistack`) for transient error messages:

```typescript
function handleApiError(error: AxiosError<ApiErrorResponse>) {
  const message = error.response?.data?.error?.message ?? 'An unexpected error occurred';
  showToast({ type: 'error', message });
}
```

### Validation Error Display

For 400 errors with `details` array, map each error to the corresponding form field:

```typescript
if (error.response?.status === 400 && error.response.data.error.details) {
  const details = error.response.data.error.details as Array<{ field: string; message: string }>;
  details.forEach(({ field, message }) => {
    setError(field as keyof FormValues, { message });
  });
}
```

---

## 11. Performance Considerations

### Code Splitting

Use `React.lazy` and `Suspense` for route-level code splitting:

```typescript
const DashboardPage = lazy(() => import('./features/dashboard/DashboardPage'));
const ExpenseListPage = lazy(() => import('./features/expenses/ExpenseListPage'));
```

### Debounced Search

The expense list search input should debounce API calls (300ms) to avoid excessive requests:

```typescript
const debouncedSearch = useDebounce(searchTerm, 300);

useEffect(() => {
  dispatch(fetchExpenses({ ...filters, search: debouncedSearch }));
}, [debouncedSearch]);
```

### Memoization

- Use `React.memo` on expensive list row components (`ExpenseTableRow`).
- Use `useMemo` for derived data (filtered lists, chart data transformations).
- Use `useCallback` for event handlers passed to child components.

### Bundle Size

- Tree-shake MUI by importing from `@mui/material/Button` instead of `@mui/material`.
- Use `date-fns` instead of Moment.js.
- Recharts supports tree-shaking per chart type.

---

## 12. Environment Configuration

### Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `VITE_API_BASE_URL` | No | `http://localhost:3000/api` | Backend API base URL |

### `.env.example`

```env
# Backend API
VITE_API_BASE_URL=http://localhost:3000/api
```

### Config Module (`src/config/env.ts`)

All `import.meta.env` accesses are centralised here. No other file reads env variables directly.

```typescript
// config/env.ts
export const env = {
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api',
} as const;
```

### Theme Module (`src/theme/theme.ts`)

MUI theme customisation lives here, keeping it out of `App.tsx` and `providers.tsx`:

```typescript
// theme/theme.ts
import { createTheme } from '@mui/material/styles';

export const theme = createTheme({
  palette: {
    primary: { main: '#1976D2' },
    secondary: { main: '#9C27B0' },
  },
  // typography, component overrides…
});
```

### Vite Config

```typescript
// vite.config.ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
});
```

The dev server proxy eliminates CORS issues during development. In production, serve the SPA behind a reverse proxy that routes `/api` to the backend.
