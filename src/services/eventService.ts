import { env } from '../config/env';
import type { ExpenseStatusChangeEvent } from '../types/sse.types';

const TOKEN_KEY = 'expense_tracker_token';

type SSEEventHandler = (event: ExpenseStatusChangeEvent) => void;
type SSEErrorHandler = (error: Event) => void;

export type SSEConnectHandler = () => void;

/**
 * Opens a Server-Sent Events connection to GET /events/stream.
 * JWT is passed as a query parameter because EventSource cannot set headers.
 */
export function connectSSE(
  onEvent: SSEEventHandler,
  onError?: SSEErrorHandler,
  onConnect?: SSEConnectHandler,
): EventSource {
  const token = localStorage.getItem(TOKEN_KEY) ?? '';
  const url = `${env.apiBaseUrl}/events/stream?token=${encodeURIComponent(token)}`;
  const es = new EventSource(url);

  es.addEventListener('connected', () => {
    onConnect?.();
  });

  es.addEventListener('expense_status_change', (e: MessageEvent) => {
    try {
      const data = JSON.parse(e.data as string) as ExpenseStatusChangeEvent;
      onEvent(data);
    } catch {
      // Ignore malformed events
    }
  });

  es.onerror = (err) => {
    onError?.(err);
  };

  return es;
}

export function disconnectSSE(es: EventSource): void {
  es.close();
}
