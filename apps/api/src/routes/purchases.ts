import { Router } from 'express';

import { postPurchase, putPurchaseVoid } from '../stock/purchaseController.js';

export const purchasesRouter = Router();

purchasesRouter.post('/', postPurchase);
purchasesRouter.put('/:id/void', putPurchaseVoid);
