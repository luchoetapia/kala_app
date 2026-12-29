import type { Paginated, ProfessionalsQuery } from '@kala_app/shared';
import { and, asc, desc, eq, exists, gt, inArray, lt, ne, or, sql } from 'drizzle-orm';

import { plain } from '../db/plain.js';
import { invitations, memberships, users } from '../db/schema/auth.js';
import { professionals, professionalSchedules, timeOff } from '../db/schema/professional.js';
import type { Tx } from '../db/withBusiness.js';
import { publicUrl } from '../storage/storage.js';
import { Professional } from './models/Professional.js';
import { ProfessionalSchedule } from './models/ProfessionalSchedule.js';
import { TimeOff } from './models/TimeOff.js';

// Reciben la transacción de withBusiness: RLS filtra por negocio.

const SOON_MS = 7 * 24 * 60 * 60 * 1000;

/** Los datos con el usuario. Si dejó el equipo o la invitación venció, no tiene. */
function selectProfiles(tx: Tx, now: Date) {
    return tx
        .select({
            id: professionals.id,
            name: professionals.name,
            phone: professionals.phone,
            commissionPct: professionals.commissionPct,
            isActive: professionals.isActive,
            photoPath: professionals.photoPath,
            userId: users.id,
            userEmail: users.email,
            invitedEmail: invitations.email,
        })
        .from(professionals)
        .leftJoin(
            memberships,
            and(eq(memberships.businessId, professionals.businessId), eq(memberships.userId, professionals.userId)),
        )
        .leftJoin(users, eq(users.id, memberships.userId))
        .leftJoin(
            invitations,
            and(
                eq(invitations.id, professionals.invitationId),
                eq(invitations.status, 'pending'),
                gt(invitations.expiresAt, now),
            ),
        )
        .$dynamic();
}

type ProfileRow = Awaited<ReturnType<typeof selectProfiles>>[number];

const toProfile = ({ userId, userEmail, invitedEmail, photoPath, ...values }: ProfileRow, currentUserId: string) => ({
    ...values,
    photoUrl: publicUrl(photoPath),
    user: userEmail
        ? { status: 'active' as const, email: userEmail, isMe: userId === currentUserId }
        : invitedEmail
            ? { status: 'invited' as const, email: invitedEmail, isMe: false }
            : null,
});

export async function listProfessionals(
    tx: Tx,
    { page, pageSize, search, status, weekdays, sort }: ProfessionalsQuery,
    { userId, now }: { userId: string; now: Date },
) {
    const worksOn = (weekday: number) =>
        exists(
            tx
                .select({ one: sql`1` })
                .from(professionalSchedules)
                .where(
                    and(
                        eq(professionalSchedules.businessId, professionals.businessId),
                        eq(professionalSchedules.professionalId, professionals.id),
                        eq(professionalSchedules.weekday, weekday),
                    ),
                ),
        );
    const matches = and(
        search
            ? or(...[professionals.name, professionals.phone].map((column) => sql`strpos(${plain(column)}, ${plain(search)}) > 0`))
            : undefined,
        status === 'all' ? undefined : eq(professionals.isActive, status === 'active'),
        ...weekdays.map(worksOn),
    );
    const rows = await selectProfiles(tx, now)
        .where(matches)
        // El id desempata, para que nadie se repita ni falte entre páginas.
        .orderBy((sort === '-name' ? desc : asc)(plain(professionals.name)), asc(professionals.id))
        .limit(pageSize)
        .offset((page - 1) * pageSize);

    const ids = rows.map((row) => row.id);
    const days = await tx
        .selectDistinct({ professionalId: professionalSchedules.professionalId, weekday: professionalSchedules.weekday })
        .from(professionalSchedules)
        .where(inArray(professionalSchedules.professionalId, ids))
        .orderBy(asc(professionalSchedules.weekday));
    const absences = await tx
        .select()
        .from(timeOff)
        .where(
            and(
                inArray(timeOff.professionalId, ids),
                gt(timeOff.endAt, now),
                lt(timeOff.startAt, new Date(now.getTime() + SOON_MS)),
            ),
        )
        .orderBy(asc(timeOff.startAt));

    const items = rows.map((row) => {
        const absence = absences.find((a) => a.professionalId === row.id);
        return {
            ...toProfile(row, userId),
            weekdays: days.filter((d) => d.professionalId === row.id).map((d) => d.weekday),
            /** La actual o la primera de los próximos 7 días. */
            upcomingTimeOff: absence ? new TimeOff(absence.id, absence) : null,
        };
    });
    return { items, total: await tx.$count(professionals, matches) } satisfies Paginated<unknown>;
}

/** La ficha: los datos, la semana y las ausencias que no terminaron. */
export async function findProfile(tx: Tx, id: string, { userId, now }: { userId: string; now: Date }) {
    const [row] = await selectProfiles(tx, now).where(eq(professionals.id, id));
    if (!row) return null;
    const schedule = await tx
        .select({
            weekday: professionalSchedules.weekday,
            startTime: professionalSchedules.startTime,
            endTime: professionalSchedules.endTime,
        })
        .from(professionalSchedules)
        .where(eq(professionalSchedules.professionalId, id))
        .orderBy(asc(professionalSchedules.weekday), asc(professionalSchedules.startTime));
    const absences = await tx
        .select()
        .from(timeOff)
        .where(and(eq(timeOff.professionalId, id), gt(timeOff.endAt, now)))
        .orderBy(asc(timeOff.startAt));
    return { ...toProfile(row, userId), schedule, timeOff: absences.map((a) => new TimeOff(a.id, a)) };
}

/** Frena otras altas y ediciones del equipo hasta terminar, para que dos a la vez no pasen el cupo. */
export async function lockTeam(tx: Tx, businessId: string) {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`professionals:${businessId}`}, 0))`);
}

export function countActive(tx: Tx) {
    return tx.$count(professionals, eq(professionals.isActive, true));
}

/** Bloquea la fila: aceptar una invitación también la modifica. */
export async function findForUpdate(tx: Tx, id: string) {
    const [row] = await tx.select().from(professionals).where(eq(professionals.id, id)).for('update');
    return row ? new Professional(row.id, row, row) : null;
}

export async function professionalExists(tx: Tx, id: string) {
    return (await tx.$count(professionals, eq(professionals.id, id))) > 0;
}

export async function isUserLinked(tx: Tx, userId: string) {
    return (await tx.$count(professionals, eq(professionals.userId, userId))) > 0;
}

export async function saveProfessional(tx: Tx, businessId: string, professional: Professional) {
    const { id, ...values } = professional;
    await tx
        .insert(professionals)
        .values({ businessId, id, ...values })
        .onConflictDoUpdate({ target: [professionals.businessId, professionals.id], set: values });
}

export async function replaceSchedule(tx: Tx, businessId: string, { professionalId, slots }: ProfessionalSchedule) {
    await tx.delete(professionalSchedules).where(eq(professionalSchedules.professionalId, professionalId));
    if (slots.length) {
        await tx.insert(professionalSchedules).values(slots.map((slot) => ({ businessId, professionalId, ...slot })));
    }
}

export async function saveTimeOff(tx: Tx, businessId: string, { id, ...values }: TimeOff) {
    await tx.insert(timeOff).values({ businessId, id, ...values });
}

/** false si esa profesional no tiene esa ausencia. */
export async function deleteTimeOff(tx: Tx, professionalId: string, id: string) {
    const deleted = await tx
        .delete(timeOff)
        .where(and(eq(timeOff.id, id), eq(timeOff.professionalId, professionalId)))
        .returning({ id: timeOff.id });
    return deleted.length > 0;
}

/** Al aceptar la invitación. Si volvió al equipo con otra ficha, la anterior queda sin usuario. */
export async function linkInvitedUser(tx: Tx, invitationId: string, userId: string) {
    const [invited] = await tx
        .select({ id: professionals.id })
        .from(professionals)
        .where(eq(professionals.invitationId, invitationId));
    if (!invited) return;
    await tx
        .update(professionals)
        .set({ userId: null })
        .where(and(eq(professionals.userId, userId), ne(professionals.id, invited.id)));
    await tx.update(professionals).set({ userId }).where(eq(professionals.id, invited.id));
}
