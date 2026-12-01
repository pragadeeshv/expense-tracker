import { useCallback, useEffect, useRef, useState } from 'react';
import { useSnackbar } from 'notistack';
import { connectSSE, disconnectSSE } from '../services/eventService';
import { updateExpenseStatus, upsertExpense } from '../features/expenses/expensesSlice';
import { useAppDispatch, useAppSelector } from '../stores/hooks';
import { expensesService } from '../features/expenses/expensesService';
import { STATUS_LABELS } from '../constants/statuses';
import type { ExpenseStatusChangeEvent } from '../types/sse.types';
import type { ExpenseStatus } from '../types/expense.types';

export type SSEConnectionState = 'connecting' | 'connected' | 'error' | 'disconnected';

function toastVariant(
  status: ExpenseStatus,
): 'success' | 'warning' | 'error' | 'info' {
  switch (status) {
    case 'COMPLETED':
    case 'APPROVED':
      return 'success';
    case 'REJECTED':
    case 'FAILED':
      return 'error';
    case 'APPROVAL_REQUIRED':
    case 'PROCESSING':
    case 'SUBMITTED':
      return 'warning';
    default:
      return 'info';
  }
}

/**
 * Manages the SSE connection for real-time expense status updates.
 * Mount once inside an authenticated layout (e.g. DashboardLayout).
 */
export function useExpenseSSE() {
  const dispatch = useAppDispatch();
  const { enqueueSnackbar } = useSnackbar();
  const isAuthenticated = useAppSelector((state) => state.auth.status === 'authenticated');
  const [connectionState, setConnectionState] = useState<SSEConnectionState>('disconnected');

  const esRef = useRef<EventSource | null>(null);

  const handleEvent = useCallback(
    (event: ExpenseStatusChangeEvent) => {
      dispatch(
        updateExpenseStatus({ expenseId: event.expenseId, toStatus: event.toStatus }),
      );

      const label = STATUS_LABELS[event.toStatus] ?? event.toStatus;
      enqueueSnackbar(`Expense #${event.expenseId} status changed to ${label}`, {
        variant: toastVariant(event.toStatus),
      });

      void expensesService
        .getById(event.expenseId)
        .then((res) => dispatch(upsertExpense(res.data.data)))
        .catch(() => {
          /* list refresh on next navigation is acceptable */
        });
    },
    [dispatch, enqueueSnackbar],
  );

  useEffect(() => {
    if (!isAuthenticated) {
      setConnectionState('disconnected');
      if (esRef.current) {
        disconnectSSE(esRef.current);
        esRef.current = null;
      }
      return;
    }

    setConnectionState('connecting');
    esRef.current = connectSSE(
      handleEvent,
      () => setConnectionState('error'),
      () => setConnectionState('connected'),
    );

    esRef.current.onopen = () => setConnectionState('connected');

    return () => {
      if (esRef.current) {
        disconnectSSE(esRef.current);
        esRef.current = null;
      }
      setConnectionState('disconnected');
    };
  }, [isAuthenticated, handleEvent]);

  return { connectionState };
}