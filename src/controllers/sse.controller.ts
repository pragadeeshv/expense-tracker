import type { Request, Response } from 'express';
import { expenseEventEmitter, EXPENSE_UPDATED_EVENT } from '../utils/event-emitter';
import type { ExpenseEvent } from '../utils/event-emitter';
import { logger } from '../utils/logger';

export function streamExpenseUpdatesHandler(req: Request, res: Response): void {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  // Send initial connection confirmation
  res.write('data: {"connected":true}\n\n');

  const userId = req.user!.id;
  const userRole = req.user!.role;

  const onExpenseUpdated = (event: ExpenseEvent): void => {
    // ADMIN sees all events; USER sees only their own expense events
    if (userRole === 'ADMIN' || event.employeeId === userId) {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    }
  };

  expenseEventEmitter.on(EXPENSE_UPDATED_EVENT, onExpenseUpdated);

  const cleanup = (): void => {
    expenseEventEmitter.removeListener(EXPENSE_UPDATED_EVENT, onExpenseUpdated);
    logger.info({ userId }, 'SSE connection closed');
  };

  req.on('close', cleanup);
  req.on('end', cleanup);
}
