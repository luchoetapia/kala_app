import type { AppointmentView, TeamMember } from '@kala_app/shared';
import { and, asc, eq, exists, gt, inArray, isNull, lt, ne, notInArray, or, type SQL, sql } from 'drizzle-orm';

import { plain } from '../db/plain.js';
import { appointmentItems, appointments } from '../db/schema/appointments.js';
import { businesses, users } from '../db/schema/auth.js';
import { clients } from '../db/schema/clients.js';
import { professionals, professionalSchedules, timeOff } from '../db/schema/professional.js';
import { services } from '../db/schema/services.js';
import type { Tx } from '../db/withBusiness.js';
import { publicUrl } from '../storage/storage.js';
import { Appointment } from './Appointment.js';

// Reciben la transacción de withBusiness: RLS filtra por negocio.

async function selectViews(tx: Tx, matches: SQL | undefined): Promise<AppointmentView[]> {
    const rows = await tx
        .select({
            id: appointments.id,
            status: appointments.status,
            source: appointments.source,
            startAt: appointments.startAt,
            endAt: appointments.endAt,
            notes: appointments.notes,
            createdAt: appointments.createdAt,
            createdByName: users.name,
            client: { id: clients.id, name: clients.name, phone: clients.phone },
        })
        .from(appointments)
        .leftJoin(clients, and(eq(clients.businessId, appointments.businessId), eq(clients.id, appointments.clientId)))
        .leftJoin(users, eq(users.id, appointments.createdBy))
        .where(matches)
        .orderBy(asc(appointments.startAt), asc(appointments.id));

    const items = await tx
        .select({
            appointmentId: appointmentItems.appointmentId,
            id: appointmentItems.id,
            serviceId: appointmentItems.serviceId,
            serviceName: services.name,
            professionalId: appointmentItems.professionalId,
            professionalName: professionals.name,
            startAt: appointmentItems.startAt,
            endAt: appointmentItems.endAt,
            price: appointmentItems.price,
        })
        .from(appointmentItems)
        .innerJoin(services, and(eq(services.businessId, appointmentItems.businessId), eq(services.id, appointmentItems.serviceId)))
        .innerJoin(
            professionals,
            and(eq(professionals.businessId, appointmentItems.businessId), eq(professionals.id, appointmentItems.professionalId)),
        )
        .where(inArray(appointmentItems.appointmentId, rows.map((row) => row.id)))
        .orderBy(asc(appointmentItems.startAt));

    const views = new Map(rows.map((row) => [row.id, { ...row, items: [] as AppointmentView['items'] }]));
    for (const { appointmentId, ...item } of items) views.get(appointmentId)!.items.push(item);
    return [...views.values()];
}

/** Los de la agenda que tocan ese rango, enteros aunque atienda más de una persona. */
export function listAppointments(
    tx: Tx,
    { from, to, professionalId }: { from: Date; to: Date; professionalId?: string },
) {
    const attends =
        professionalId &&
        exists(
            tx
                .select({ one: sql`1` })
                .from(appointmentItems)
                .where(
                    and(
                        eq(appointmentItems.businessId, appointments.businessId),
                        eq(appointmentItems.appointmentId, appointments.id),
                        eq(appointmentItems.professionalId, professionalId),
                    ),
                ),
        );
    return selectViews(
        tx,
        and(lt(appointments.startAt, to), gt(appointments.endAt, from), ne(appointments.source, 'past'), attends || undefined),
    );
}

export async function findAppointmentView(tx: Tx, id: string) {
    return (await selectViews(tx, eq(appointments.id, id)))[0] ?? null;
}

/** Bloquea la fila, para que dos ediciones a la vez no se pisen. */
export async function findAppointmentForUpdate(tx: Tx, id: string) {
    const [row] = await tx.select().from(appointments).where(eq(appointments.id, id)).for('update');
    if (!row) return null;
    const items = await tx
        .select({
            id: appointmentItems.id,
            serviceId: appointmentItems.serviceId,
            professionalId: appointmentItems.professionalId,
            startAt: appointmentItems.startAt,
            endAt: appointmentItems.endAt,
            price: appointmentItems.price,
            workId: appointmentItems.workId,
            commissionPct: appointmentItems.commissionPct,
            commissionAmount: appointmentItems.commissionAmount,
        })
        .from(appointmentItems)
        .where(eq(appointmentItems.appointmentId, id))
        .orderBy(asc(appointmentItems.startAt));
    return new Appointment(row.id, { ...row, items });
}

export async function saveAppointment(tx: Tx, businessId: string, appointment: Appointment) {
    const { id, items, clientId, status, source, notes, createdBy, startAt, endAt } = appointment;
    const values = { clientId, status, source, notes, createdBy, startAt, endAt };
    await tx
        .insert(appointments)
        .values({ businessId, id, ...values })
        .onConflictDoUpdate({ target: [appointments.businessId, appointments.id], set: values });

    await tx
        .delete(appointmentItems)
        .where(and(eq(appointmentItems.appointmentId, id), notInArray(appointmentItems.id, items.map((item) => item.id))));
    for (const { id: itemId, ...item } of items) {
        await tx
            .insert(appointmentItems)
            .values({ businessId, id: itemId, appointmentId: id, ...item })
            .onConflictDoUpdate({ target: [appointmentItems.businessId, appointmentItems.id], set: item });
    }
}

/** La ficha de quien consulta, aunque esté inactiva; null si no atiende. */
export async function findOwnProfessionalId(tx: Tx, userId: string) {
    const [row] = await tx.select({ id: professionals.id }).from(professionals).where(eq(professionals.userId, userId));
    return row?.id ?? null;
}

/** Quienes atienden hoy; con `professionalId`, solo esa persona. */
export async function listTeam(
    tx: Tx,
    { from, to, professionalId }: { from: Date; to: Date; professionalId?: string },
): Promise<TeamMember[]> {
    const team = await tx
        .select({ id: professionals.id, name: professionals.name, photoPath: professionals.photoPath })
        .from(professionals)
        .where(and(eq(professionals.isActive, true), professionalId ? eq(professionals.id, professionalId) : undefined))
        .orderBy(asc(plain(professionals.name)), asc(professionals.id));
    const ids = team.map(({ id }) => id);

    const schedules = await tx
        .select({
            professionalId: professionalSchedules.professionalId,
            weekday: professionalSchedules.weekday,
            startTime: professionalSchedules.startTime,
            endTime: professionalSchedules.endTime,
        })
        .from(professionalSchedules)
        .where(inArray(professionalSchedules.professionalId, ids))
        .orderBy(asc(professionalSchedules.weekday), asc(professionalSchedules.startTime));
    const absences = await tx
        .select({
            professionalId: timeOff.professionalId,
            startAt: timeOff.startAt,
            endAt: timeOff.endAt,
            reason: timeOff.reason,
        })
        .from(timeOff)
        .where(
            and(
                or(isNull(timeOff.professionalId), inArray(timeOff.professionalId, ids)),
                lt(timeOff.startAt, to),
                gt(timeOff.endAt, from),
            ),
        )
        .orderBy(asc(timeOff.startAt), asc(timeOff.id));

    return team.map(({ photoPath, ...member }) => ({
        ...member,
        photoUrl: publicUrl(photoPath),
        schedule: schedules.filter((slot) => slot.professionalId === member.id).map(({ professionalId: _, ...slot }) => slot),
        timeOff: absences
            .filter((absence) => absence.professionalId === null || absence.professionalId === member.id)
            .map(({ professionalId: _, ...absence }) => absence),
    }));
}

/** Qué comisión cobra hoy cada quien. */
export async function findCommissions(tx: Tx, ids: string[]) {
    const rows = await tx
        .select({ id: professionals.id, pct: professionals.commissionPct })
        .from(professionals)
        .where(inArray(professionals.id, ids));
    return new Map(rows.map(({ id, pct }) => [id, pct]));
}

/** El mediodía de ese día en el negocio; null si todavía no llegó. */
export async function findPastNoon(tx: Tx, businessId: string, date: string) {
    const [row] = await tx
        .select({
            noon: sql<Date>`(${date}::date + time '12:00') at time zone ${businesses.timezone}`.mapWith(appointments.startAt),
            isPast: sql<boolean>`${date}::date <= (now() at time zone ${businesses.timezone})::date`,
        })
        .from(businesses)
        .where(eq(businesses.id, businessId));
    return row!.isPast ? row!.noon : null;
}

/** Impide que lo borren hasta terminar. */
export async function isClientAvailable(tx: Tx, id: string) {
    const [row] = await tx
        .select({ isArchived: clients.isArchived })
        .from(clients)
        .where(eq(clients.id, id))
        .for('key share');
    return row !== undefined && !row.isArchived;
}

export function findActiveServices(tx: Tx, ids: string[]) {
    return tx
        .select({ id: services.id, durationMinutes: services.durationMinutes, price: services.price })
        .from(services)
        .where(and(inArray(services.id, ids), eq(services.isActive, true)));
}

export function countActiveProfessionals(tx: Tx, ids: string[]) {
    return tx.$count(professionals, and(inArray(professionals.id, ids), eq(professionals.isActive, true)));
}
