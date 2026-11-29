import type { Request, Response, NextFunction } from 'express';
import * as expenseService from '../services/expense.service';
import type { CreateExpenseInput, UpdateExpenseInput, ExpenseListQuery } from '../schemas/expense.schema';
import type { ApproveExpenseInput, RejectExpenseInput } from '../schemas/expense.schema';

export async function createExpense(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    // req.user is guaranteed by the authenticate middleware
    const userId = req.user!.id;
    const data = req.body as CreateExpenseInput;
    const expense = await expenseService.createExpense(userId, data);
    res.status(201).json({ success: true, data: expense });
  } catch (err) {
    next(err);
  }
}

export async function listExpenses(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const role = req.user!.role;
    const query = req.query as unknown as ExpenseListQuery;
    const { expenses, meta } = await expenseService.listExpenses(userId, role, query);
    res.status(200).json({ success: true, data: expenses, meta });
  } catch (err) {
    next(err);
  }
}

export async function getExpenseById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const role = req.user!.role;
    const expenseId = req.params['id'] as unknown as number;
    const expense = await expenseService.getExpenseById(expenseId, userId, role);
    res.status(200).json({ success: true, data: expense });
  } catch (err) {
    next(err);
  }
}

export async function updateExpense(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const role = req.user!.role;
    const expenseId = req.params['id'] as unknown as number;
    const data = req.body as UpdateExpenseInput;
    const expense = await expenseService.updateExpense(expenseId, userId, role, data);
    res.status(200).json({ success: true, data: expense });
  } catch (err) {
    next(err);
  }
}

export async function removeExpense(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const role = req.user!.role;
    const expenseId = req.params['id'] as unknown as number;
    const result = await expenseService.removeExpense(expenseId, userId, role);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function submitExpenseHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const expenseId = req.params['id'] as unknown as number;
    const userId = req.user!.id;
    const result = await expenseService.submitExpense(expenseId, userId);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function approveExpenseHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const expenseId = req.params['id'] as unknown as number;
    const adminId = req.user!.id;
    const { comments } = req.body as ApproveExpenseInput;
    const result = await expenseService.approveExpense(expenseId, adminId, comments);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function rejectExpenseHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const expenseId = req.params['id'] as unknown as number;
    const adminId = req.user!.id;
    const { comments } = req.body as RejectExpenseInput;
    const result = await expenseService.rejectExpense(expenseId, adminId, comments);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function getExpenseHistoryHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const expenseId = req.params['id'] as unknown as number;
    const userId = req.user!.id;
    const role = req.user!.role;
    const history = await expenseService.getExpenseHistory(expenseId, userId, role);
    res.json({ success: true, data: history });
  } catch (err) {
    next(err);
  }
}
