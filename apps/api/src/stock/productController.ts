import type { RequestHandler } from 'express';

import {
    countProduct,
    createProduct,
    editProduct,
    getDayMovements,
    getProduct,
    getProducts,
    getRecentMovements,
    loseProduct,
    removeProduct,
    voidLoss,
} from './productService.js';

export const listProductsPage: RequestHandler = async (req, res) => {
    res.json(await getProducts(res.locals.ctx, req.query));
};

export const getProductById: RequestHandler<{ id: string }> = async (req, res) => {
    const product = await getProduct(res.locals.ctx, req.params.id);
    if (!product) return void res.status(404).json({ code: 'not_found' });
    res.json(product);
};

export const postProduct: RequestHandler = async (req, res) => {
    res.status(201).json(await createProduct(res.locals.ctx, req.body));
};

export const patchProduct: RequestHandler<{ id: string }> = async (req, res) => {
    const product = await editProduct(res.locals.ctx, req.params.id, req.body ?? {});
    if (!product) return void res.status(404).json({ code: 'not_found' });
    res.json(product);
};

export const deleteProductById: RequestHandler<{ id: string }> = async (req, res) => {
    if (!(await removeProduct(res.locals.ctx, req.params.id))) return void res.status(404).json({ code: 'not_found' });
    res.status(204).end();
};

export const postProductLoss: RequestHandler<{ id: string }> = async (req, res) => {
    const product = await loseProduct(res.locals.ctx, req.params.id, req.body ?? {});
    if (!product) return void res.status(404).json({ code: 'not_found' });
    res.json(product);
};

export const putProductLossVoid: RequestHandler<{ id: string; movementId: string }> = async (req, res) => {
    const product = await voidLoss(res.locals.ctx, req.params.id, req.params.movementId);
    if (!product) return void res.status(404).json({ code: 'not_found' });
    res.json(product);
};

export const putProductCount: RequestHandler<{ id: string }> = async (req, res) => {
    const product = await countProduct(res.locals.ctx, req.params.id, req.body ?? {});
    if (!product) return void res.status(404).json({ code: 'not_found' });
    res.json(product);
};

export const listProductMovements: RequestHandler<{ id: string }> = async (req, res) => {
    const movements = await getRecentMovements(res.locals.ctx, req.params.id);
    if (!movements) return void res.status(404).json({ code: 'not_found' });
    res.json(movements);
};

export const listProductDayMovements: RequestHandler<{ id: string; date: string }> = async (req, res) => {
    const movements = await getDayMovements(res.locals.ctx, req.params.id, req.params.date);
    if (!movements) return void res.status(404).json({ code: 'not_found' });
    res.json(movements);
};
