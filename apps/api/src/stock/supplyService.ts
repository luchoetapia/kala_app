import { supplyChange, type SupplyInput } from '@kala_app/shared';
import { z } from 'zod';

import type { Ctx } from '../business/context.js';
import { getToday } from '../business/getToday.js';
import { ConflictError } from '../ConflictError.js';
import type { Tx } from '../db/withBusiness.js';
import { findMovement, moveStock, reverse } from './movementRepository.js';
import type { Product } from './Product.js';
import { findProductForUpdate } from './productRepository.js';
import { moveSupplies, type Supply } from './supplyRepository.js';

type WorkSupplies = { id: string; supplies?: SupplyInput[] };

/**
 * Deja anotados los insumos de los trabajos de un turno: lo que no cambió no se toca, lo que cambió se revierte y se
 * anota de nuevo, y lo que ya no se nombra vuelve al stock. `day` es el del turno.
 */
export async function saveSupplies(tx: Tx, ctx: Ctx, saved: Supply[], works: WorkSupplies[], day: string) {
    const named = works.flatMap(({ id: workId, supplies = [] }) => supplies.map((supply) => ({ workId, supply })));
    const ids = named.flatMap(({ supply }) => supply.id ?? []);
    if (new Set(ids).size !== ids.length || ids.some((id) => !saved.some((row) => row.id === id))) {
        reject('Hay insumos que no son de este turno');
    }

    const added: { workId: string; supply: SupplyInput; isCorrection: boolean }[] = [];
    const reverted = new Set<Supply>();
    for (const { workId, supply } of named) {
        const before = saved.find(({ id }) => id === supply.id);
        if (before && isSame(before, supply)) {
            if (before.workId !== workId) await moveSupplies(tx, [before.id], workId);
            continue;
        }
        if (before) reverted.add(before);
        added.push({ workId, supply, isCorrection: before?.product.id === supply.productId });
    }
    for (const row of saved.filter(({ id }) => !ids.includes(id))) {
        const target = works.find(({ id }) => id === row.workId) ?? works[0]!;
        if (target.supplies) reverted.add(row);
        else if (target.id !== row.workId) await moveSupplies(tx, [row.id], target.id);
    }
    if (!added.length && !reverted.size) return;

    const products = await lockProducts(tx, [...[...reverted].map(({ product }) => product.id), ...added.map(({ supply }) => supply.productId)]);
    await revert(tx, ctx, [...reverted], products);
    for (const { workId, supply, isCorrection } of added) {
        const product = products.get(supply.productId);
        // Uno que se desactivó después se puede corregir, pero no agregar.
        if (!product || (!product.values.isActive && !isCorrection)) throw new ConflictError('product_unavailable');
        if ((product.values.tracking === 'amount') !== 'quantity' in supply) reject('Un insumo no se cuenta de esa forma');
        const change = supplyChange(supply);
        const moved = await moveStock(tx, ctx.businessId, product, {
            ...change,
            kind: 'use',
            workId,
            // Seguir uno empezado no gasta otro envase.
            unitCost: change.quantity ? product.values.lastUnitCost : null,
            occurredOn: day,
            createdBy: ctx.userId,
        });
        products.set(moved.id, moved);
    }
}

/** Los devuelve al stock. */
export async function returnSupplies(tx: Tx, ctx: Ctx, supplies: Supply[]) {
    await revert(tx, ctx, supplies, await lockProducts(tx, supplies.map(({ product }) => product.id)));
}

async function revert(tx: Tx, ctx: Ctx, supplies: Supply[], products: Map<string, Product>) {
    const occurredOn = await getToday(tx, ctx.businessId);
    for (const { id, product, workId } of supplies) {
        const movement = (await findMovement(tx, product.id, id))!;
        const moved = await moveStock(tx, ctx.businessId, products.get(product.id)!, {
            ...reverse(movement),
            kind: 'use',
            workId,
            unitCost: movement.unitCost,
            reversesId: id,
            occurredOn,
            createdBy: ctx.userId,
        });
        products.set(moved.id, moved);
    }
}

/** Siempre en el mismo orden: dos turnos a la vez con los mismos insumos no se traban entre sí. */
async function lockProducts(tx: Tx, ids: string[]) {
    const products = new Map<string, Product>();
    for (const id of [...new Set(ids)].sort()) {
        const product = await findProductForUpdate(tx, id);
        if (product) products.set(id, product);
    }
    return products;
}

const isSame = (before: Supply, supply: SupplyInput) =>
    before.product.id === supply.productId &&
    ('quantity' in supply
        ? before.quantity === supply.quantity
        : before.used === supply.used && before.isFinished === supply.isFinished);

function reject(message: string): never {
    throw new z.ZodError([{ code: 'custom', path: ['works', 'supplies'], message, input: undefined }]);
}
