import { Router } from 'express';

import {
    deleteProductById,
    getProductById,
    listProductDayMovements,
    listProductMovements,
    listProductsPage,
    patchProduct,
    postProduct,
    postProductLoss,
    putProductCount,
    putProductLossVoid,
} from '../stock/productController.js';

export const productsRouter = Router();

productsRouter.get('/', listProductsPage);
productsRouter.get('/:id', getProductById);
productsRouter.post('/', postProduct);
productsRouter.patch('/:id', patchProduct);
productsRouter.delete('/:id', deleteProductById);
productsRouter.get('/:id/movements', listProductMovements);
productsRouter.get('/:id/movements/:date', listProductDayMovements);
productsRouter.post('/:id/losses', postProductLoss);
productsRouter.put('/:id/losses/:movementId/void', putProductLossVoid);
productsRouter.put('/:id/count', putProductCount);
