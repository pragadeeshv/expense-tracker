import { createBrowserRouter, Navigate } from 'react-router-dom';

// Placeholder pages — replaced in later phases
const PlaceholderPage = ({ name }: { name: string }) => (
  <div style={{ padding: 32 }}>
    <h1>{name}</h1>
    <p>This page will be implemented in a later phase.</p>
  </div>
);

export const router = createBrowserRouter([
  {
    path: '/login',
    element: <PlaceholderPage name="Login" />,
  },
  {
    path: '/',
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: 'dashboard', element: <PlaceholderPage name="Dashboard" /> },
      { path: 'expenses', element: <PlaceholderPage name="Expenses" /> },
      { path: 'expenses/new', element: <PlaceholderPage name="New Expense" /> },
      { path: 'expenses/:id', element: <PlaceholderPage name="Expense Detail" /> },
      { path: 'expenses/:id/edit', element: <PlaceholderPage name="Edit Expense" /> },
      { path: 'admin/approvals', element: <PlaceholderPage name="Approval Queue" /> },
      { path: 'admin/users', element: <PlaceholderPage name="User Management" /> },
      { path: '*', element: <PlaceholderPage name="404 Not Found" /> },
    ],
  },
]);
