import { randomUUID } from 'node:crypto';

import { and, eq, gt, isNull, or } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

import { getCurrentPrice, getItem } from '../catalog/catalogService.js';
import { businessAddons, subscriptions } from '../db/schema/access.js';
import { businesses, memberships, users } from '../db/schema/auth.js';
import { createInitialCategories } from '../expenses/initialCategories.js';
import { slugSchema } from './businessSchema.js';

// Todo este archivo usa la conexión de administración: la API no puede asignarse planes ni extras.

type NewBusiness = {
    ownerEmail: string;
    name: string;
    slug: string;
    planKey: string;
    fullAccessUntil: Date | null;
};

export function createBusiness(db: NodePgDatabase, input: NewBusiness) {
    return db.transaction(async (tx) => {
        const slug = slugSchema.parse(input.slug);
        const [owner] = await tx.select().from(users).where(eq(users.email, input.ownerEmail.toLowerCase()));
        if (!owner) throw new Error(`${input.ownerEmail} todavía no se registró`);

        const createdAt = new Date();
        const [business] = await tx
            .insert(businesses)
            .values({ id: randomUUID(), name: input.name, slug, createdAt })
            .onConflictDoNothing({ target: businesses.slug })
            .returning();
        if (!business) throw new Error(`El subdominio "${slug}" ya está en uso`);

        await tx
            .insert(memberships)
            .values({ id: randomUUID(), businessId: business.id, userId: owner.id, role: 'owner', createdAt });
        await setPlan(tx, { slug, planKey: input.planKey, fullAccessUntil: input.fullAccessUntil });
        await createInitialCategories(tx, business.id);
        return business;
    });
}

/** Sin `fullAccessUntil` conserva la fecha que tenía; null es sin vencimiento. */
export async function setPlan(
    db: NodePgDatabase,
    { slug, planKey, fullAccessUntil }: { slug: string; planKey: string; fullAccessUntil?: Date | null },
) {
    const businessId = await findBusinessId(db, slug);
    const [current] = await db.select().from(subscriptions).where(eq(subscriptions.businessId, businessId));
    const renews = current?.planKey === planKey;
    const item = await findItem(db, planKey, 'plan', renews);

    const values = {
        planKey: item.key,
        // Quien renueva conserva su precio pactado; quien cambia de plan toma el vigente.
        agreedPrice: (renews ? current.agreedPrice : null) ?? (await getCurrentPrice(db, item.key)),
        ...(fullAccessUntil !== undefined && { fullAccessUntil }),
    };
    const [saved] = await db
        .insert(subscriptions)
        .values({ businessId, ...values })
        .onConflictDoUpdate({ target: subscriptions.businessId, set: values })
        .returning();
    return saved!;
}

export async function addAddon(
    db: NodePgDatabase,
    { slug, addonKey, quantity = 1, endsAt = null }: { slug: string; addonKey: string; quantity?: number; endsAt?: Date | null },
) {
    const businessId = await findBusinessId(db, slug);
    const item = await findItem(db, addonKey, 'addon');
    const [saved] = await db
        .insert(businessAddons)
        .values({ businessId, addonKey: item.key, quantity, endsAt, agreedPrice: await getCurrentPrice(db, item.key) })
        .returning();
    return saved!;
}

/** Termina ahora todas las contrataciones vigentes de ese extra. */
export async function endAddon(db: NodePgDatabase, { slug, addonKey }: { slug: string; addonKey: string }) {
    const businessId = await findBusinessId(db, slug);
    const now = new Date();
    const ended = await db
        .update(businessAddons)
        .set({ endsAt: now })
        .where(
            and(
                eq(businessAddons.businessId, businessId),
                eq(businessAddons.addonKey, addonKey),
                or(isNull(businessAddons.endsAt), gt(businessAddons.endsAt, now)),
            ),
        )
        .returning();
    if (!ended.length) throw new Error(`${slug} no tiene "${addonKey}" vigente`);
    return ended;
}

async function findBusinessId(db: NodePgDatabase, slug: string) {
    const [business] = await db.select({ id: businesses.id }).from(businesses).where(eq(businesses.slug, slug));
    if (!business) throw new Error(`No existe el negocio "${slug}"`);
    return business.id;
}

async function findItem(db: NodePgDatabase, key: string, type: 'plan' | 'addon', alreadyHasIt = false) {
    const item = await getItem(db, key);
    if (item?.type !== type) throw new Error(`"${key}" no es un ${type === 'plan' ? 'plan' : 'extra'} del catálogo`);
    if (!item.forSale && !alreadyHasIt) throw new Error(`"${key}" no está a la venta`);
    return item;
}
