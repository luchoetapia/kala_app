import type { RequestHandler } from 'express';

import { createExpense, editExpense, getExpenses, payExpense, voidExpense } from './expenseService.js';

export const listMonthExpenses: RequestHandler = async (req, res) => {
    res.json(await getExpenses(res.locals.ctx, req.query as Parameters<typeof getExpenses>[1]));
};

export const postExpense: RequestHandler = async (req, res) => {
    res.status(201).json(await createExpense(res.locals.ctx, req.body));
};

export const patchExpense: RequestHandler<{ id: string }> = async (req, res) => {
    const expense = await editExpense(res.locals.ctx, req.params.id, req.body);
    if (!expense) return void res.status(404).json({ code: 'not_found' });
    res.json(expense);
};

export const putExpensePayment: RequestHandler<{ id: string }> = async (req, res) => {
    const expense = await payExpense(res.locals.ctx, req.params.id, req.body);
    if (!expense) return void res.status(404).json({ code: 'not_found' });
    res.json(expense);
};

export const putExpenseVoid: RequestHandler<{ id: string }> = async (req, res) => {
    if (!(await voidExpense(res.locals.ctx, req.params.id))) return void res.status(404).json({ code: 'not_found' });
    res.status(204).end();
};
