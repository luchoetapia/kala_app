import type { RequestHandler } from 'express';

import { createProduct, editProduct, getProduct, getProducts, removeProduct } from './productService.js';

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
    const product = await editProduct(res.locals.ctx, req.params.id, req.body);
    if (!product) return void res.status(404).json({ code: 'not_found' });
    res.json(product);
};

export const deleteProductById: RequestHandler<{ id: string }> = async (req, res) => {
    if (!(await removeProduct(res.locals.ctx, req.params.id))) return void res.status(404).json({ code: 'not_found' });
    res.status(204).end();
};
