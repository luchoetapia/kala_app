import { Router } from 'express';

import { listMonthExpenses, patchExpense, postExpense, putExpensePayment, putExpenseVoid } from '../expenses/expenseController.js';

export const expensesRouter = Router();

expensesRouter.get('/', listMonthExpenses);
expensesRouter.post('/', postExpense);
expensesRouter.patch('/:id', patchExpense);
expensesRouter.put('/:id/payment', putExpensePayment);
expensesRouter.put('/:id/void', putExpenseVoid);
