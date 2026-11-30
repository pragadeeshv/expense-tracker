import { useAppSelector, useAppDispatch } from '../stores/hooks';
import { logout } from '../features/auth/authSlice';

export function useAuth() {
  const dispatch = useAppDispatch();
  const { user, token, status, error } = useAppSelector((state) => state.auth);

  const isAuthenticated = status === 'authenticated';
  const isAdmin = user?.role === 'ADMIN';
  const isLoading = status === 'loading' || (status === 'idle' && token !== null);

  const handleLogout = () => {
    dispatch(logout());
  };

  return { user, token, status, error, isAuthenticated, isAdmin, isLoading, logout: handleLogout };
}
