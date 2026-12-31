import type { RequestHandler } from 'express';

import { createPurchase, getSuppliers, voidPurchase } from './purchaseService.js';

export const listSupplierNames: RequestHandler = async (_req, res) => {
    res.json(await getSuppliers(res.locals.ctx));
};

export const postPurchase: RequestHandler = async (req, res) => {
    res.status(201).json(await createPurchase(res.locals.ctx, req.body ?? {}));
};

export const putPurchaseVoid: RequestHandler<{ id: string }> = async (req, res) => {
    if (!(await voidPurchase(res.locals.ctx, req.params.id))) return void res.status(404).json({ code: 'not_found' });
    res.status(204).end();
};
