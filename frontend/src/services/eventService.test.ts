import { connectSSE, disconnectSSE } from './eventService';

/** Minimal EventSource stand-in (jsdom has none). */
class FakeEventSource {
  static last: FakeEventSource;
  listeners: Record<string, (e: MessageEvent) => void> = {};
  onerror: ((e: Event) => void) | null = null;
  close = jest.fn();
  url: string;
  constructor(url: string) {
    this.url = url;
    FakeEventSource.last = this;
  }
  addEventListener(type: string, fn: (e: MessageEvent) => void) {
    this.listeners[type] = fn;
  }
  emit(type: string, data: string) {
    this.listeners[type]?.({ data } as MessageEvent);
  }
}

beforeAll(() => {
  Object.assign(globalThis, { EventSource: FakeEventSource });
});

describe('eventService', () => {
  it('opens the stream with the JWT in the query string (EventSource cannot send headers)', () => {
    localStorage.setItem('expense_tracker_token', 'jwt with spaces');

    connectSSE(jest.fn());

    expect(FakeEventSource.last.url).toBe('http://api.test/api/events/stream?token=jwt%20with%20spaces');
  });

  it('forwards connected, status-change and error events', () => {
    const onEvent = jest.fn();
    const onError = jest.fn();
    const onConnect = jest.fn();
    connectSSE(onEvent, onError, onConnect);
    const es = FakeEventSource.last;

    es.emit('connected', '{}');
    es.emit('expense_status_change', JSON.stringify({ expenseId: 5, toStatus: 'COMPLETED' }));
    es.onerror?.(new Event('error'));

    expect(onConnect).toHaveBeenCalled();
    expect(onEvent).toHaveBeenCalledWith({ expenseId: 5, toStatus: 'COMPLETED' });
    expect(onError).toHaveBeenCalled();
  });

  it('ignores malformed event payloads', () => {
    const onEvent = jest.fn();
    connectSSE(onEvent);

    FakeEventSource.last.emit('expense_status_change', 'not json');

    expect(onEvent).not.toHaveBeenCalled();
  });

  it('closes the stream', () => {
    const es = connectSSE(jest.fn());
    disconnectSSE(es);
    expect(FakeEventSource.last.close).toHaveBeenCalled();
  });
});
