import { Router } from 'express';

import { listExpenseCategories, patchExpenseCategory, postExpenseCategory } from '../expenses/categoryController.js';

export const expenseCategoriesRouter = Router();

expenseCategoriesRouter.get('/', listExpenseCategories);
expenseCategoriesRouter.post('/', postExpenseCategory);
expenseCategoriesRouter.patch('/:id', patchExpenseCategory);
