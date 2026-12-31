import { Router } from 'express';

import { listRecurring, patchRecurring, postRecurring } from '../expenses/recurringExpenseController.js';

export const recurringExpensesRouter = Router();

recurringExpensesRouter.get('/', listRecurring);
recurringExpensesRouter.post('/', postRecurring);
recurringExpensesRouter.patch('/:id', patchRecurring);
