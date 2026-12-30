import type { AppointmentView } from '@kala_app/shared';
import { and, asc, eq, exists, gt, inArray, lt, notInArray, type SQL, sql } from 'drizzle-orm';

import { plain } from '../db/plain.js';
import { appointmentItems, appointments } from '../db/schema/appointments.js';
import { clients } from '../db/schema/clients.js';
import { professionals } from '../db/schema/professional.js';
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
            client: { id: clients.id, name: clients.name, phone: clients.phone },
        })
        .from(appointments)
        .leftJoin(clients, and(eq(clients.businessId, appointments.businessId), eq(clients.id, appointments.clientId)))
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

/** Los que tocan ese rango, enteros aunque atienda más de una persona. */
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
    return selectViews(tx, and(lt(appointments.startAt, to), gt(appointments.endAt, from), attends || undefined));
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
export async function listTeam(tx: Tx, professionalId?: string) {
    const rows = await tx
        .select({ id: professionals.id, name: professionals.name, photoPath: professionals.photoPath })
        .from(professionals)
        .where(and(eq(professionals.isActive, true), professionalId ? eq(professionals.id, professionalId) : undefined))
        .orderBy(asc(plain(professionals.name)), asc(professionals.id));
    return rows.map(({ photoPath, ...row }) => ({ ...row, photoUrl: publicUrl(photoPath) }));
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
