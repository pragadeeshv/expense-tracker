import { env } from '../config/env';
import type { ExpenseStatusChangeEvent } from '../types/sse.types';

export function connectSSE(
  token: string,
  onEvent: (event: ExpenseStatusChangeEvent) => void,
  onError?: () => void,
): EventSource {
  const url = `${env.apiBaseUrl}/events/stream?token=${encodeURIComponent(token)}`;
  const es = new EventSource(url);

  es.addEventListener('expense_status_change', (e: MessageEvent) => {
    const data = JSON.parse(e.data as string) as ExpenseStatusChangeEvent;
    onEvent(data);
  });

  if (onError) {
    es.onerror = onError;
  }

  return es;
}

export function disconnectSSE(es: EventSource): void {
  es.close();
}
