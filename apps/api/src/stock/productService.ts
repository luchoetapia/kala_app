import { type CreateProduct, productsQuerySchema, type ProductView, type UpdateProduct } from '@kala_app/shared';
import { z } from 'zod';

import { assertActive, assertOwner, assertWritable } from '../access/assert.js';
import type { Ctx } from '../business/context.js';
import { getToday } from '../business/getToday.js';
import { ConflictError } from '../ConflictError.js';
import { withBusiness } from '../db/withBusiness.js';
import { moveStock } from './movementRepository.js';
import { Product } from './Product.js';
import {
    deleteProduct,
    findProductForUpdate,
    findProductView,
    insertProduct,
    isProductInUse,
    listProducts,
    updateProduct,
} from './productRepository.js';

/** Los costos son solo de quien administra. */
const forRole = ({ role }: Ctx, product: ProductView): ProductView =>
    role === 'owner' ? product : { ...product, lastUnitCost: null, canDelete: false };

export async function getProducts(ctx: Ctx, query: z.input<typeof productsQuerySchema>) {
    assertActive(ctx);
    const filters = productsQuerySchema.parse(query);
    const { items, total } = await withBusiness(ctx.businessId, (tx) => listProducts(tx, filters));
    return { items: items.map((product) => forRole(ctx, product)), total };
}

/** null si el negocio no tiene ese insumo. */
export async function getProduct(ctx: Ctx, id: string) {
    assertActive(ctx);
    const productId = z.uuid().parse(id);
    const product = await withBusiness(ctx.businessId, (tx) => findProductView(tx, productId));
    return product && forRole(ctx, product);
}

export async function createProduct(ctx: Ctx, input: CreateProduct) {
    assertOwner(ctx);
    assertWritable(ctx);
    const { product, initial } = Product.create(input);
    return withBusiness(ctx.businessId, async (tx) => {
        await insertProduct(tx, ctx.businessId, product);
        const occurredOn = await getToday(tx, ctx.businessId);
        await moveStock(tx, ctx.businessId, product, { ...initial, kind: 'initial', occurredOn, createdBy: ctx.userId });
        return (await findProductView(tx, product.id))!;
    });
}

/** null si el negocio no tiene ese insumo. */
export async function editProduct(ctx: Ctx, id: string, changes: Partial<UpdateProduct>) {
    assertOwner(ctx);
    assertWritable(ctx);
    const productId = z.uuid().parse(id);
    return withBusiness(ctx.businessId, async (tx) => {
        const current = await findProductForUpdate(tx, productId);
        if (!current) return null;
        await updateProduct(tx, current.edit(changes));
        return findProductView(tx, productId);
    });
}

/** Con movimientos no se borra: se desactiva. false si el negocio no tiene ese insumo. */
export async function removeProduct(ctx: Ctx, id: string) {
    assertOwner(ctx);
    assertWritable(ctx);
    const productId = z.uuid().parse(id);
    return withBusiness(ctx.businessId, async (tx) => {
        // Con la fila bloqueada, nadie le carga una compra mientras se borra.
        if (!(await findProductForUpdate(tx, productId))) return false;
        if (await isProductInUse(tx, productId)) throw new ConflictError('product_in_use');
        await deleteProduct(tx, productId);
        return true;
    });
}
