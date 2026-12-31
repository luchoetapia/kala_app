import type { RequestHandler } from 'express';

import { createCategory, editCategory, getCategories } from './categoryService.js';

export const listExpenseCategories: RequestHandler = async (_req, res) => {
    res.json(await getCategories(res.locals.ctx));
};

export const postExpenseCategory: RequestHandler = async (req, res) => {
    res.status(201).json(await createCategory(res.locals.ctx, req.body));
};

export const patchExpenseCategory: RequestHandler<{ id: string }> = async (req, res) => {
    const category = await editCategory(res.locals.ctx, req.params.id, req.body);
    if (!category) return void res.status(404).json({ code: 'not_found' });
    res.json(category);
};
