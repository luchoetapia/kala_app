import { type CreateProduct, type Loss, type ProductCount, productsQuerySchema, type ProductView, type UpdateProduct } from '@kala_app/shared';
import { z } from 'zod';

import { assertActive, assertOwner, assertWritable } from '../access/assert.js';
import type { Ctx } from '../business/context.js';
import { getToday } from '../business/getToday.js';
import { ConflictError } from '../ConflictError.js';
import { type Tx, withBusiness } from '../db/withBusiness.js';
import {
    findMovement,
    isReversed,
    listDayMovements,
    listRecentMovements,
    moveStock,
    reverse,
} from './movementRepository.js';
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

/** null si el negocio no tiene ese insumo. */
export const loseProduct = (ctx: Ctx, id: string, input: Loss) =>
    changeStock(ctx, id, async (_tx, product) => ({ ...product.lose(input), kind: 'loss' }));

/** Guarda la diferencia con lo que hay de verdad. null si el negocio no tiene ese insumo. */
export const countProduct = (ctx: Ctx, id: string, input: ProductCount) =>
    changeStock(ctx, id, async (_tx, product) => {
        const change = product.count(input);
        return change && { ...change, kind: 'adjustment' };
    });

/** Le hace un movimiento contrario. null si el negocio no tiene ese insumo o esa pérdida. */
export function voidLoss(ctx: Ctx, id: string, lossId: string) {
    const movementId = z.uuid().parse(lossId);
    return changeStock(ctx, id, async (tx, product) => {
        const loss = await findMovement(tx, product.id, movementId);
        if (!loss) return 'not_found';
        if (loss.kind !== 'loss' || loss.reversesId || (await isReversed(tx, movementId))) throw new ConflictError('movement_closed');
        const { reason, note, unitCost } = loss;
        return { ...reverse(loss), kind: 'loss', reason, note, unitCost, reversesId: movementId };
    });
}

type NewMovement = Omit<Parameters<typeof moveStock>[3], 'occurredOn' | 'createdBy'>;

/** `next` recibe el insumo bloqueado y dice qué movimiento hacer; null es ninguno. */
async function changeStock(ctx: Ctx, id: string, next: (tx: Tx, product: Product) => Promise<NewMovement | 'not_found' | null>) {
    assertOwner(ctx);
    assertWritable(ctx);
    const productId = z.uuid().parse(id);
    return withBusiness(ctx.businessId, async (tx) => {
        const product = await findProductForUpdate(tx, productId);
        const movement = product && (await next(tx, product));
        if (!product || movement === 'not_found') return null;
        if (movement) {
            const occurredOn = await getToday(tx, ctx.businessId);
            await moveStock(tx, ctx.businessId, product, { ...movement, occurredOn, createdBy: ctx.userId });
        }
        return findProductView(tx, productId);
    });
}

/** Los últimos 20. null si el negocio no tiene ese insumo. */
export const getRecentMovements = (ctx: Ctx, id: string) => readMovements(ctx, id, listRecentMovements);

/** Los de un día. null si el negocio no tiene ese insumo. */
export function getDayMovements(ctx: Ctx, id: string, date: string) {
    const day = z.iso.date().parse(date);
    return readMovements(ctx, id, (tx, productId) => listDayMovements(tx, productId, day));
}

async function readMovements<T>(ctx: Ctx, id: string, read: (tx: Tx, productId: string) => Promise<T>) {
    assertOwner(ctx);
    const productId = z.uuid().parse(id);
    return withBusiness(ctx.businessId, async (tx) => ((await findProductView(tx, productId)) ? read(tx, productId) : null));
}
