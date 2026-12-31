import { randomUUID } from 'node:crypto';

import { and, asc, eq, isNull, sql } from 'drizzle-orm';

import { plain } from '../db/plain.js';
import { products, purchases, stockMovements, suppliers } from '../db/schema/stock.js';
import type { Tx } from '../db/withBusiness.js';

// Reciben la transacción de withBusiness: RLS filtra por negocio.

/** Los nombres, para sugerirlos al cargar una compra. */
export async function listSuppliers(tx: Tx) {
    const rows = await tx.select({ name: suppliers.name }).from(suppliers).orderBy(asc(plain(suppliers.name)));
    return rows.map(({ name }) => name);
}

/** El que ya existe con ese nombre, sin distinguir mayúsculas ni tildes; si no, uno nuevo. */
export async function findOrCreateSupplier(tx: Tx, businessId: string, name: string) {
    const [existing] = await tx
        .select({ id: suppliers.id })
        .from(suppliers)
        .where(sql`${plain(suppliers.name)} = ${plain(name)}`)
        .limit(1);
    if (existing) return existing.id;
    const id = randomUUID();
    await tx.insert(suppliers).values({ businessId, id, name });
    return id;
}

export async function insertPurchase(tx: Tx, purchase: Omit<typeof purchases.$inferInsert, 'source'>) {
    await tx.insert(purchases).values({ ...purchase, source: 'panel' });
}

export async function findPurchaseForUpdate(tx: Tx, id: string) {
    const [row] = await tx.select().from(purchases).where(eq(purchases.id, id)).for('update');
    return row ?? null;
}

export async function markPurchaseVoided(tx: Tx, id: string, voidedBy: string) {
    await tx.update(purchases).set({ voidedAt: new Date(), voidedBy }).where(eq(purchases.id, id));
}

/** El movimiento con el que entró. */
export async function getPurchaseMovement(tx: Tx, purchaseId: string) {
    const [row] = await tx
        .select()
        .from(stockMovements)
        .where(and(eq(stockMovements.purchaseId, purchaseId), isNull(stockMovements.reversesId)));
    return row!;
}

/** El de la compra vigente con la fecha más nueva: se puede cargar una vieja después. */
export async function refreshLastUnitCost(tx: Tx, productId: string) {
    const lastUnitCost = sql`(
        select p.total_cost / p.quantity from purchases p
        where p.product_id = ${productId} and p.voided_at is null
        order by p.purchased_on desc, p.created_at desc limit 1
    )`;
    await tx.update(products).set({ lastUnitCost }).where(eq(products.id, productId));
}
