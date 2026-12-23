import { catalogItemSchema } from '@kala_app/shared';
import { and, desc, eq, gt, isNull, lte, or } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { union } from 'drizzle-orm/pg-core';
import { z } from 'zod';

import { businessAddons, catalogItems, catalogPrices, subscriptions } from '../db/schema/access.js';

const priceSchema = z.object({
    itemKey: z.string(),
    amount: z.number().nonnegative().multipleOf(0.01).max(9_999_999_999),
    validFrom: z.date(),
});

export async function getItem(db: NodePgDatabase, key: string) {
    const [item] = await db.select().from(catalogItems).where(eq(catalogItems.key, key));
    return item;
}

export async function saveItem(db: NodePgDatabase, input: z.input<typeof catalogItemSchema>) {
    const { key, type, ...values } = catalogItemSchema.parse(input);
    const [saved] = await db
        .insert(catalogItems)
        .values({ key, type, ...values })
        .onConflictDoUpdate({ target: catalogItems.key, set: values, setWhere: eq(catalogItems.type, type) })
        .returning();
    if (!saved) throw new Error(`"${key}" ya existe con otro tipo: un plan no puede pasar a extra ni al revés`);
    return saved;
}

export async function addPrice(db: NodePgDatabase, input: z.input<typeof priceSchema>, now = new Date()) {
    const price = priceSchema.parse(input);
    if (!(await getItem(db, price.itemKey))) throw new Error(`No existe "${price.itemKey}" en el catálogo`);

    // Un precio programado se puede corregir; uno que ya rige queda como historial.
    const [saved] = await db
        .insert(catalogPrices)
        .values(price)
        .onConflictDoUpdate({
            target: [catalogPrices.itemKey, catalogPrices.validFrom],
            set: { amount: price.amount },
            setWhere: gt(catalogPrices.validFrom, now),
        })
        .returning();
    if (!saved) throw new Error('Ese precio ya rige y no se puede cambiar: agregá uno con otra fecha');
    return saved;
}

export async function getCurrentPrice(db: NodePgDatabase, itemKey: string, now = new Date()) {
    const [price] = await db
        .select({ amount: catalogPrices.amount })
        .from(catalogPrices)
        .where(and(eq(catalogPrices.itemKey, itemKey), lte(catalogPrices.validFrom, now)))
        .orderBy(desc(catalogPrices.validFrom))
        .limit(1);
    return price?.amount ?? null;
}

/** Necesita la conexión de administración: con la de la API, RLS esconde a los negocios. */
export async function countBusinessesUsing(db: NodePgDatabase, itemKey: string, now = new Date()) {
    const rows = await union(
        db.select({ id: subscriptions.businessId }).from(subscriptions).where(eq(subscriptions.planKey, itemKey)),
        db
            .select({ id: businessAddons.businessId })
            .from(businessAddons)
            .where(
                and(
                    eq(businessAddons.addonKey, itemKey),
                    or(isNull(businessAddons.endsAt), gt(businessAddons.endsAt, now)),
                ),
            ),
    );
    return rows.length;
}
