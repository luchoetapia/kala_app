import { Router } from 'express';

import { listSupplierNames } from '../stock/purchaseController.js';

export const suppliersRouter = Router();

suppliersRouter.get('/', listSupplierNames);
