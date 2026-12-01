import { createBrowserRouter, Navigate } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import AdminRoute from './AdminRoute';
import LoginPage from '../features/auth/LoginPage';
import AuthLayout from '../layouts/AuthLayout';
import DashboardLayout from '../layouts/DashboardLayout';
import DashboardPage from '../features/dashboard/DashboardPage';
import ExpensesPage from '../features/expenses/ExpensesPage';
import ExpenseFormPage from '../features/expenses/ExpenseFormPage';
import ExpenseDetailPage from '../features/expenses/ExpenseDetailPage';
import ApprovalsPage from '../features/approvals/ApprovalsPage';
import UserManagementPage from '../features/users/UserManagementPage';
import NotFoundPage from '../features/NotFoundPage';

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
          { path: '/expenses/new', element: <ExpenseFormPage /> },
          { path: '/expenses/:id', element: <ExpenseDetailPage /> },
          { path: '/expenses/:id/edit', element: <ExpenseFormPage /> },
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
          { path: '/admin/users', element: <UserManagementPage /> },
        ],
      },
    ],
  },

  // Fallback
  { path: '*', element: <NotFoundPage /> },
]);
