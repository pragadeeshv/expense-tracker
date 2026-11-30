import { useEffect, useRef } from 'react';
import { useAppDispatch, useAppSelector } from '../stores/hooks';
import { fetchMeThunk } from '../features/auth/authSlice';

/**
 * Runs once at app startup.
 * If a token is already in localStorage, attempt to rehydrate the user.
 */
export default function AppInit({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const token = useAppSelector((state) => state.auth.token);
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    if (token) {
      void dispatch(fetchMeThunk());
    }
  }, [dispatch, token]);

  return <>{children}</>;
}
