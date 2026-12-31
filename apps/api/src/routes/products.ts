import { Router } from 'express';

import {
    deleteProductById,
    getProductById,
    listProductsPage,
    patchProduct,
    postProduct,
} from '../stock/productController.js';

export const productsRouter = Router();

productsRouter.get('/', listProductsPage);
productsRouter.get('/:id', getProductById);
productsRouter.post('/', postProduct);
productsRouter.patch('/:id', patchProduct);
productsRouter.delete('/:id', deleteProductById);
