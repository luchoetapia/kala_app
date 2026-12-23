import { type Access, resolveAccess } from '@kala_app/shared';
import { asc, eq, gt, inArray, isNull, or } from 'drizzle-orm';

import { db } from '../db/client.js';
import { businessAddons, catalogItems, subscriptions } from '../db/schema/access.js';
import { businesses, memberships } from '../db/schema/auth.js';
import { withBusiness } from '../db/with-business.js';

export type Role = 'owner' | 'professional';
export type Ctx = { userId: string; businessId: string; role: Role; access: Access };

export async function getMemberships(userId: string) {
    const rows = await db
        .select({ id: businesses.id, name: businesses.name, slug: businesses.slug, role: memberships.role })
        .from(memberships)
        .innerJoin(businesses, eq(businesses.id, memberships.businessId))
        .where(eq(memberships.userId, userId))
        .orderBy(asc(memberships.createdAt), asc(memberships.id));
    // Better Auth guarda varios roles separados por coma.
    return rows.map((row) => ({ ...row, role: (row.role.split(',').includes('owner') ? 'owner' : 'professional') as Role }));
}

/** Sin negocio elegido usa el primero; si ya no pertenece al elegido, no hay contexto. */
export async function getContext(
    userId: string,
    activeBusinessId: string | null | undefined,
    own: Awaited<ReturnType<typeof getMemberships>>,
): Promise<Ctx | null> {
    const active = activeBusinessId ? own.find((b) => b.id === activeBusinessId) : own[0];
    if (!active) return null;
    return { userId, businessId: active.id, role: active.role, access: await getAccess(active.id) };
}

async function getAccess(businessId: string): Promise<Access> {
    const now = new Date();
    const access = await withBusiness(businessId, async (tx) => {
        const [subscription] = await tx.select().from(subscriptions);
        const addons = await tx
            .select()
            .from(businessAddons)
            .where(or(isNull(businessAddons.endsAt), gt(businessAddons.endsAt, now)));
        const keys = [...addons.map((a) => a.addonKey), ...(subscription ? [subscription.planKey] : [])];
        const catalog = await tx.select().from(catalogItems).where(inArray(catalogItems.key, keys));
        return resolveAccess({ subscription, addons, catalog, now });
    });
    if (access.unknownKeys.length) {
        console.error(`Catálogo con claves desconocidas (negocio ${businessId}):`, access.unknownKeys);
    }
    return access;
}
