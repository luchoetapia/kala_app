import { type Access, resolveAccess } from '@kala_app/shared';
import { and, asc, eq, gt, inArray, isNull, or } from 'drizzle-orm';

import { db } from '../db/client.js';
import { businessAddons, catalogItems, subscriptions } from '../db/schema/access.js';
import { businesses, memberships } from '../db/schema/auth.js';
import { professionals } from '../db/schema/professional.js';
import { withBusiness } from '../db/withBusiness.js';
import { publicUrl } from '../storage/storage.js';

export type Role = 'owner' | 'professional';
/** Solo para mostrar; lo que se puede usar lo decide `access`. */
export type Plan = { key: string; fullAccessUntil: Date | null; isTrial: boolean };
export type Ctx = {
    userId: string;
    businessId: string;
    role: Role;
    access: Access;
    plan: Plan | null;
    /** Una profesional desactivada sigue entrando, pero solo para consultar. A la dueña no le aplica. */
    isDeactivated: boolean;
};

export async function getMemberships(userId: string) {
    const rows = await db
        .select({
            id: businesses.id,
            name: businesses.name,
            slug: businesses.slug,
            logo: businesses.logo,
            logoSmall: businesses.logoSmall,
            primaryColor: businesses.primaryColor,
            secondaryColor: businesses.secondaryColor,
            timezone: businesses.timezone,
            role: memberships.role,
        })
        .from(memberships)
        .innerJoin(businesses, eq(businesses.id, memberships.businessId))
        .where(eq(memberships.userId, userId))
        .orderBy(asc(memberships.createdAt), asc(memberships.id));
    // Better Auth guarda varios roles separados por coma.
    return rows.map((row) => ({
        ...row,
        logo: publicUrl(row.logo),
        logoSmall: publicUrl(row.logoSmall),
        role: (row.role.split(',').includes('owner') ? 'owner' : 'professional') as Role,
    }));
}

/** Sin negocio elegido usa el primero; si ya no pertenece al elegido, no hay contexto. */
export async function getContext(
    userId: string,
    activeBusinessId: string | null | undefined,
    own: Awaited<ReturnType<typeof getMemberships>>,
): Promise<Ctx | null> {
    const active = activeBusinessId ? own.find((b) => b.id === activeBusinessId) : own[0];
    if (!active) return null;
    return { userId, businessId: active.id, role: active.role, ...(await getPlanAndAccess(active.id, userId, active.role)) };
}

async function getPlanAndAccess(
    businessId: string,
    userId: string,
    role: Role,
): Promise<Pick<Ctx, 'plan' | 'access' | 'isDeactivated'>> {
    const now = new Date();
    const { subscription, access, isDeactivated } = await withBusiness(businessId, async (tx) => {
        const [subscription] = await tx.select().from(subscriptions);
        const addons = await tx
            .select()
            .from(businessAddons)
            .where(or(isNull(businessAddons.endsAt), gt(businessAddons.endsAt, now)));
        const keys = [...addons.map((a) => a.addonKey), ...(subscription ? [subscription.planKey] : [])];
        const catalog = await tx.select().from(catalogItems).where(inArray(catalogItems.key, keys));
        const isDeactivated =
            role === 'professional' &&
            (await tx.$count(professionals, and(eq(professionals.userId, userId), eq(professionals.isActive, false)))) > 0;
        return { subscription, access: resolveAccess({ subscription, addons, catalog, now }), isDeactivated };
    });
    if (access.unknownKeys.length) {
        console.error(`Catálogo con claves desconocidas (negocio ${businessId}):`, access.unknownKeys);
    }
    return {
        access,
        isDeactivated,
        plan: subscription
            ? {
                key: subscription.planKey,
                fullAccessUntil: subscription.fullAccessUntil,
                // Quien todavía no contrató no tiene precio pactado.
                isTrial: subscription.agreedPrice === null && subscription.fullAccessUntil !== null,
            }
            : null,
    };
}
