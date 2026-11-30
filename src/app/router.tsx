import { createBrowserRouter, Navigate } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import AdminRoute from './AdminRoute';
import LoginPage from '../features/auth/LoginPage';
import AuthLayout from '../layouts/AuthLayout';
import DashboardLayout from '../layouts/DashboardLayout';

// Lazy placeholders — will be replaced in later phases
const DashboardPage = () => <div style={{ padding: 24 }}>Dashboard (Phase 4)</div>;
const ExpensesPage = () => <div style={{ padding: 24 }}>Expenses (Phase 5)</div>;
const CreateExpensePage = () => <div style={{ padding: 24 }}>Create Expense (Phase 6)</div>;
const EditExpensePage = () => <div style={{ padding: 24 }}>Edit Expense (Phase 6)</div>;
const ExpenseDetailPage = () => <div style={{ padding: 24 }}>Expense Detail (Phase 7)</div>;
const ApprovalsPage = () => <div style={{ padding: 24 }}>Approval Queue (Phase 8)</div>;
const UsersPage = () => <div style={{ padding: 24 }}>User Management (Phase 8)</div>;
const NotFoundPage = () => (
  <div style={{ padding: 24 }}>
    <h2>404 – Page not found</h2>
  </div>
);

export const router = createBrowserRouter([
  // Public auth routes
  {
    element: <AuthLayout />,
    children: [{ path: '/login', element: <LoginPage /> }],
  },

  // Protected (any authenticated user) — uses DashboardLayout
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <DashboardLayout />,
        children: [
          { path: '/', element: <Navigate to="/dashboard" replace /> },
          { path: '/dashboard', element: <DashboardPage /> },
          { path: '/expenses', element: <ExpensesPage /> },
          { path: '/expenses/new', element: <CreateExpensePage /> },
          { path: '/expenses/:id', element: <ExpenseDetailPage /> },
          { path: '/expenses/:id/edit', element: <EditExpensePage /> },
        ],
      },
    ],
  },

  // Admin-only — also uses DashboardLayout
  {
    element: <AdminRoute />,
    children: [
      {
        element: <DashboardLayout />,
        children: [
          { path: '/admin/approvals', element: <ApprovalsPage /> },
          { path: '/admin/users', element: <UsersPage /> },
        ],
      },
    ],
  },

  // Fallback
  { path: '*', element: <NotFoundPage /> },
]);
