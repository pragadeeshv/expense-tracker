import type { Request, Response } from 'express';
import { expenseEventEmitter, EXPENSE_UPDATED_EVENT } from '../utils/event-emitter';
import type { ExpenseEvent } from '../utils/event-emitter';
import { logger } from '../utils/logger';

export function streamExpenseUpdatesHandler(req: Request, res: Response): void {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  // Stop nginx and similar reverse proxies from buffering the stream
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  // L-3: Send initial named event per API_SPECIFICATION.md §9.1
  res.write('event: connected\ndata: {}\n\n');

  const userId = req.user!.id;
  const userRole = req.user!.role;

  const onExpenseUpdated = (event: ExpenseEvent): void => {
    // ADMIN sees all events; USER sees only their own expense events
    if (userRole === 'ADMIN' || event.employeeId === userId) {
      // L-3: Use named event type so browser EventSource fires 'expense_status_change'
      res.write(`event: expense_status_change\ndata: ${JSON.stringify(event)}\n\n`);
    }
  };

  expenseEventEmitter.on(EXPENSE_UPDATED_EVENT, onExpenseUpdated);

  // H-2: Send heartbeat every 30 seconds to prevent proxy/load-balancer timeouts (SSE-6)
  const heartbeatInterval = setInterval(() => {
    res.write(': heartbeat\n\n');
  }, 30_000);

  const cleanup = (): void => {
    clearInterval(heartbeatInterval);
    expenseEventEmitter.removeListener(EXPENSE_UPDATED_EVENT, onExpenseUpdated);
    logger.info({ userId }, 'SSE connection closed');
  };

  req.on('close', cleanup);
  req.on('end', cleanup);
}
