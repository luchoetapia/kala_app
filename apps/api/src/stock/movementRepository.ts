import { randomUUID } from 'node:crypto';

import { type DayMovements, type RecentMovements } from '@kala_app/shared';
import { and, desc, eq, lt, max, sql } from 'drizzle-orm';

import { appointments, works } from '../db/schema/appointments.js';
import { clients } from '../db/schema/clients.js';
import { products, purchases, stockMovements, suppliers } from '../db/schema/stock.js';
import type { Tx } from '../db/withBusiness.js';
import type { Product, StockChange } from './Product.js';

// Reciben la transacción de withBusiness: RLS filtra por negocio.

type Movement = StockChange &
    Pick<typeof stockMovements.$inferInsert, 'kind' | 'occurredOn' | 'createdBy' | 'unitCost' | 'reason' | 'note' | 'purchaseId' | 'workId' | 'reversesId'>;

/** El único camino para cambiar el stock. El insumo tiene que estar bloqueado. Devuelve cómo queda. */
export async function moveStock(tx: Tx, businessId: string, product: Product, movement: Movement) {
    const moved = product.move(movement);
    const { stock, openCount } = moved.values;
    // La hora real y no la de la transacción, para que varios juntos queden en orden.
    const createdAt = sql`clock_timestamp()`;
    await tx.insert(stockMovements).values({ ...movement, businessId, id: randomUUID(), productId: product.id, source: 'panel', createdAt });
    await tx.update(products).set({ stock, openCount }).where(eq(products.id, product.id));
    return moved;
}

/** Los contrarios. */
export const reverse = ({ quantity, openQuantity }: StockChange): StockChange => ({
    quantity: -quantity,
    openQuantity: -openQuantity,
});

export async function findMovement(tx: Tx, productId: string, id: string) {
    const [row] = await tx
        .select()
        .from(stockMovements)
        .where(and(eq(stockMovements.productId, productId), eq(stockMovements.id, id)));
    return row ?? null;
}

export async function isReversed(tx: Tx, id: string) {
    return (await tx.$count(stockMovements, eq(stockMovements.reversesId, id))) > 0;
}

const isReversal = sql<boolean>`${stockMovements.reversesId} is not null`;
// Con el nombre de la tabla escrito: adentro, un `id` suelto sería el del otro movimiento.
const canVoid = sql<boolean>`${stockMovements.kind} = 'loss' and ${stockMovements.reversesId} is null and not exists (
    select from stock_movements r
    where r.business_id = stock_movements.business_id and r.reverses_id = stock_movements.id
)`;

const selectViews = (tx: Tx) =>
    tx
        .select({
            id: stockMovements.id,
            kind: stockMovements.kind,
            quantity: stockMovements.quantity,
            openQuantity: stockMovements.openQuantity,
            reason: stockMovements.reason,
            note: stockMovements.note,
            supplier: suppliers.name,
            client: clients.name,
            occurredOn: stockMovements.occurredOn,
            isReversal,
            canVoid,
        })
        .from(stockMovements)
        .leftJoin(purchases, and(eq(purchases.businessId, stockMovements.businessId), eq(purchases.id, stockMovements.purchaseId)))
        .leftJoin(suppliers, and(eq(suppliers.businessId, purchases.businessId), eq(suppliers.id, purchases.supplierId)))
        .leftJoin(works, and(eq(works.businessId, stockMovements.businessId), eq(works.id, stockMovements.workId)))
        .leftJoin(appointments, and(eq(appointments.businessId, works.businessId), eq(appointments.id, works.appointmentId)))
        .leftJoin(clients, and(eq(clients.businessId, appointments.businessId), eq(clients.id, appointments.clientId)));

const NEWEST_FIRST = [desc(stockMovements.occurredOn), desc(stockMovements.createdAt), desc(stockMovements.id)];
const RECENT = 20;

export async function listRecentMovements(tx: Tx, productId: string): Promise<RecentMovements> {
    const rows = await selectViews(tx)
        .where(eq(stockMovements.productId, productId))
        .orderBy(...NEWEST_FIRST)
        .limit(RECENT + 1);
    return { items: rows.slice(0, RECENT), hasMore: rows.length > RECENT };
}

export async function listDayMovements(tx: Tx, productId: string, date: string): Promise<DayMovements> {
    const ofProduct = eq(stockMovements.productId, productId);
    const items = await selectViews(tx)
        .where(and(ofProduct, eq(stockMovements.occurredOn, date)))
        .orderBy(...NEWEST_FIRST);
    const [previous] = await tx
        .select({ date: max(stockMovements.occurredOn) })
        .from(stockMovements)
        .where(and(ofProduct, lt(stockMovements.occurredOn, date)));
    return { items, previousDate: previous!.date };
}
