import { randomUUID } from 'node:crypto';

import { and, eq, gt, inArray } from 'drizzle-orm';

import { businesses, invitations, memberships, users } from '../db/schema/auth.js';
import { professionals } from '../db/schema/professional.js';
import type { Tx } from '../db/withBusiness.js';

// Las tablas de Better Auth no tienen RLS: acá se filtra siempre por negocio.
// Se escriben directo para que la invitación y la ficha se guarden juntas o no se guarde ninguna.

/** Lo mismo que duran las de Better Auth. */
const INVITATION_MS = 48 * 60 * 60 * 1000;

/** null si ese email no es de alguien del equipo. */
export async function findMemberId(tx: Tx, businessId: string, email: string) {
    const [member] = await tx
        .select({ userId: users.id })
        .from(memberships)
        .innerJoin(users, eq(users.id, memberships.userId))
        .where(and(eq(memberships.businessId, businessId), eq(users.email, email)));
    return member?.userId ?? null;
}

export async function isMember(tx: Tx, businessId: string, userId: string) {
    return (await tx.$count(memberships, and(eq(memberships.businessId, businessId), eq(memberships.userId, userId)))) > 0;
}

/** Las que todavía se pueden aceptar, con la profesional a la que corresponden. */
export function findPendingInvitations(tx: Tx, businessId: string, email: string) {
    return tx
        .select({ id: invitations.id, professionalId: professionals.id })
        .from(invitations)
        .leftJoin(professionals, eq(professionals.invitationId, invitations.id))
        .where(
            and(
                eq(invitations.businessId, businessId),
                eq(invitations.email, email),
                eq(invitations.status, 'pending'),
                gt(invitations.expiresAt, new Date()),
            ),
        );
}

export async function cancelInvitations(tx: Tx, businessId: string, ids: string[]) {
    await tx
        .update(invitations)
        .set({ status: 'canceled' })
        .where(and(eq(invitations.businessId, businessId), inArray(invitations.id, ids), eq(invitations.status, 'pending')));
}

export async function createInvitation(tx: Tx, businessId: string, inviterId: string, email: string) {
    const id = randomUUID();
    await tx.insert(invitations).values({
        id,
        businessId,
        email,
        inviterId,
        role: 'professional',
        status: 'pending',
        expiresAt: new Date(Date.now() + INVITATION_MS),
    });
    const [names] = await tx
        .select({ businessName: businesses.name, inviterName: users.name })
        .from(businesses)
        .innerJoin(users, eq(users.id, inviterId))
        .where(eq(businesses.id, businessId));
    return { id, email, ...names! };
}
