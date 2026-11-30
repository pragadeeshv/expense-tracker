import { createBrowserRouter, Navigate } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import AdminRoute from './AdminRoute';
import LoginPage from '../features/auth/LoginPage';

// Lazy placeholders — will be replaced in later phases
const DashboardPage = () => <div>Dashboard (Phase 4)</div>;
const ExpensesPage = () => <div>Expenses (Phase 5)</div>;
const CreateExpensePage = () => <div>Create Expense (Phase 6)</div>;
const EditExpensePage = () => <div>Edit Expense (Phase 6)</div>;
const ExpenseDetailPage = () => <div>Expense Detail (Phase 7)</div>;
const ApprovalsPage = () => <div>Approvals (Phase 8)</div>;
const UsersPage = () => <div>Users (Phase 8)</div>;
const NotFoundPage = () => <div>404 – Page not found</div>;

export const router = createBrowserRouter([
  // Public
  { path: '/login', element: <LoginPage /> },

  // Protected (any authenticated user)
  {
    element: <ProtectedRoute />,
    children: [
      { path: '/', element: <Navigate to="/dashboard" replace /> },
      { path: '/dashboard', element: <DashboardPage /> },
      { path: '/expenses', element: <ExpensesPage /> },
      { path: '/expenses/new', element: <CreateExpensePage /> },
      { path: '/expenses/:id', element: <ExpenseDetailPage /> },
      { path: '/expenses/:id/edit', element: <EditExpensePage /> },
    ],
  },

  // Admin-only
  {
    element: <AdminRoute />,
    children: [
      { path: '/admin/approvals', element: <ApprovalsPage /> },
      { path: '/admin/users', element: <UsersPage /> },
    ],
  },

  // Fallback
  { path: '*', element: <NotFoundPage /> },
]);
