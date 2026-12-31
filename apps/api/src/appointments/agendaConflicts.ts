import { type AgendaConflict, fitsSchedule, OCCUPYING_STATUSES } from '@kala_app/shared';
import { and, asc, eq, gt, inArray, isNull, lt, ne, or, sql } from 'drizzle-orm';

import { appointmentItems, appointments } from '../db/schema/appointments.js';
import { businesses } from '../db/schema/auth.js';
import { clients } from '../db/schema/clients.js';
import { professionalSchedules, timeOff } from '../db/schema/professional.js';
import type { Tx } from '../db/withBusiness.js';
import type { AppointmentItem } from './Appointment.js';

type Period = { startAt: Date; endAt: Date };

/** Lo que termina a las 10 no pisa a lo que empieza a las 10. */
const overlap = (a: Period, b: Period) => a.startAt < b.endAt && b.startAt < a.endAt;

/** Hasta terminar, nadie más agenda con esas personas. Van ordenadas para que dos altas no se esperen entre sí. */
export async function lockAgendas(tx: Tx, businessId: string, professionalIds: string[]) {
    for (const id of [...new Set(professionalIds)].sort()) {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`agenda:${businessId}:${id}`}, 0))`);
    }
}

/** Con qué choca lo que se quiere agendar: otros turnos, ausencias y el horario de cada quien. */
export async function findAgendaConflicts(
    tx: Tx,
    businessId: string,
    appointmentId: string,
    items: AppointmentItem[],
): Promise<AgendaConflict[]> {
    if (!items.length) return [];
    const professionalIds = [...new Set(items.map((item) => item.professionalId))];
    const from = new Date(Math.min(...items.map((item) => item.startAt.getTime())));
    const to = new Date(Math.max(...items.map((item) => item.endAt.getTime())));

    const taken = await tx
        .select({
            professionalId: appointmentItems.professionalId,
            startAt: appointmentItems.startAt,
            endAt: appointmentItems.endAt,
            clientName: clients.name,
        })
        .from(appointmentItems)
        .innerJoin(
            appointments,
            and(eq(appointments.businessId, appointmentItems.businessId), eq(appointments.id, appointmentItems.appointmentId)),
        )
        .leftJoin(clients, and(eq(clients.businessId, appointments.businessId), eq(clients.id, appointments.clientId)))
        .where(
            and(
                inArray(appointmentItems.professionalId, professionalIds),
                inArray(appointments.status, [...OCCUPYING_STATUSES]),
                ne(appointments.id, appointmentId),
                ne(appointments.source, 'past'),
                lt(appointmentItems.startAt, to),
                gt(appointmentItems.endAt, from),
            ),
        )
        .orderBy(asc(appointmentItems.startAt), asc(appointmentItems.id));

    const absences = await tx
        .select()
        .from(timeOff)
        .where(
            and(
                or(isNull(timeOff.professionalId), inArray(timeOff.professionalId, professionalIds)),
                lt(timeOff.startAt, to),
                gt(timeOff.endAt, from),
            ),
        )
        .orderBy(asc(timeOff.startAt), asc(timeOff.id));

    const schedules = await tx
        .select()
        .from(professionalSchedules)
        .where(inArray(professionalSchedules.professionalId, professionalIds));
    const [business] = await tx.select({ timezone: businesses.timezone }).from(businesses).where(eq(businesses.id, businessId));

    const itemsOf = (professionalId: string) => items.filter((item) => item.professionalId === professionalId);
    return [
        ...taken
            .filter((other) => itemsOf(other.professionalId).some((item) => overlap(item, other)))
            .map((other) => ({ type: 'overlap' as const, ...other })),
        ...absences.flatMap(({ professionalId, startAt, endAt, reason }) =>
            // Sin profesional, la ausencia cierra el negocio y alcanza a cada quien.
            professionalIds
                .filter((id) => professionalId === null || professionalId === id)
                .filter((id) => itemsOf(id).some((item) => overlap(item, { startAt, endAt })))
                .map((id) => ({ type: 'time_off' as const, professionalId: id, startAt, endAt, reason })),
        ),
        ...items
            .filter(({ professionalId, startAt, endAt }) => {
                const slots = schedules.filter((slot) => slot.professionalId === professionalId);
                return !fitsSchedule(slots, startAt, endAt, business!.timezone);
            })
            .map(({ professionalId, startAt, endAt }) => ({ type: 'outside_schedule' as const, professionalId, startAt, endAt })),
    ];
}
