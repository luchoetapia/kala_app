import type { RequestHandler } from 'express';

import { createRecurringExpense, editRecurringExpense, getRecurringExpenses } from './recurringExpenseService.js';

export const listRecurring: RequestHandler = async (_req, res) => {
    res.json(await getRecurringExpenses(res.locals.ctx));
};

export const postRecurring: RequestHandler = async (req, res) => {
    res.status(201).json(await createRecurringExpense(res.locals.ctx, req.body));
};

export const patchRecurring: RequestHandler<{ id: string }> = async (req, res) => {
    const recurring = await editRecurringExpense(res.locals.ctx, req.params.id, req.body);
    if (!recurring) return void res.status(404).json({ code: 'not_found' });
    res.json(recurring);
};
