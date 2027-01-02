import type { SupplyView } from '@kala_app/shared';
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';

import { products, stockMovements } from '../db/schema/stock.js';
import type { Tx } from '../db/withBusiness.js';

// Reciben la transacción de withBusiness: RLS filtra por negocio.
// Un insumo usado en un trabajo es un movimiento de uso que no se revirtió.

export type Supply = SupplyView & { workId: string };

export async function findSupplies(tx: Tx, workIds: string[]): Promise<Supply[]> {
    const rows = await tx
        .select({
            id: stockMovements.id,
            workId: stockMovements.workId,
            quantity: stockMovements.quantity,
            openQuantity: stockMovements.openQuantity,
            product: {
                id: products.id,
                name: products.name,
                tracking: products.tracking,
                unit: products.unit,
                stock: products.stock,
                openCount: products.openCount,
            },
        })
        .from(stockMovements)
        .innerJoin(products, and(eq(products.businessId, stockMovements.businessId), eq(products.id, stockMovements.productId)))
        .where(
            and(
                inArray(stockMovements.workId, workIds),
                eq(stockMovements.kind, 'use'),
                isNull(stockMovements.reversesId),
                // Con el nombre de la tabla escrito: adentro, un `id` suelto sería el del otro movimiento.
                sql`not exists (
                    select from stock_movements r
                    where r.business_id = stock_movements.business_id and r.reverses_id = stock_movements.id
                )`,
            ),
        )
        .orderBy(asc(stockMovements.createdAt), asc(stockMovements.id));
    // Lo que se marcó sale de cuánto cambió el stock, como en `supplyChange`.
    return rows.map(({ quantity, openQuantity, workId, ...row }) => {
        const isNew = quantity < 0;
        return {
            ...row,
            workId: workId!,
            ...(row.product.tracking === 'amount'
                ? { used: null, isFinished: false, quantity: -quantity }
                : { used: isNew ? 'new' : 'open', isFinished: isNew ? openQuantity === 0 : openQuantity < 0, quantity: null }),
        };
    });
}

export async function moveSupplies(tx: Tx, ids: string[], workId: string) {
    await tx.update(stockMovements).set({ workId }).where(inArray(stockMovements.id, ids));
}

/** Todo lo de esos trabajos, también lo que se corrigió, pasa a otro: van a dejar de existir. */
export async function moveAllSupplies(tx: Tx, fromWorkIds: string[], workId: string) {
    await tx.update(stockMovements).set({ workId }).where(inArray(stockMovements.workId, fromWorkIds));
}
