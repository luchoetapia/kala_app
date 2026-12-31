import { z } from 'zod';

import { clientSchema } from './client.js';
import { localMoment } from './localTime.js';
import { instantSchema, type ScheduleSlot } from './professional.js';
import { serviceSchema } from './service.js';
import type { WorkView } from './work.js';

/** `pending` se muestra como "Sin confirmar" y `absent`, como "No vino". */
export const APPOINTMENT_STATUSES = ['pending', 'confirmed', 'completed', 'cancelled', 'absent'] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

/**
 * `walk_in` es una atención sin turno previo y `past`, un trabajo de antes que se cargó para la cartera: pueden no tener
 * cliente. De `past` se sabe el día, no la hora, así que no aparece en la agenda.
 */
export const APPOINTMENT_SOURCES = ['panel', 'online', 'ai', 'walk_in', 'past'] as const;
export type AppointmentSource = (typeof APPOINTMENT_SOURCES)[number];

/** Un turno sin confirmar también ocupa el horario. */
export const OCCUPYING_STATUSES = ['pending', 'confirmed', 'completed'] as const satisfies readonly AppointmentStatus[];

const STATUS_CHANGES: Record<AppointmentStatus, readonly AppointmentStatus[]> = {
    pending: ['confirmed', 'completed', 'cancelled', 'absent'],
    confirmed: ['completed', 'cancelled', 'absent'],
    completed: ['confirmed'],
    cancelled: ['confirmed'],
    absent: ['confirmed'],
};

export const canChangeStatus = (from: AppointmentStatus, to: AppointmentStatus) => STATUS_CHANGES[from].includes(to);

/** Uno detrás del otro, desde esa hora. */
export function chainItems<T extends { durationMinutes: number }>(startAt: Date, items: T[]) {
    let next = startAt;
    return items.map((item) => {
        const from = next;
        next = new Date(from.getTime() + item.durationMinutes * 60_000);
        return { ...item, startAt: from, endAt: next };
    });
}

/** Sin horarios cargados todo entra: no se piden antes del primer turno. */
export function fitsSchedule(slots: ScheduleSlot[], startAt: Date, endAt: Date, timeZone: string) {
    if (!slots.length) return true;
    const start = localMoment(startAt, timeZone);
    const end = localMoment(endAt, timeZone);
    if (start.date !== end.date) return false;

    // Dos franjas pegadas valen como una.
    let covered = start.time;
    for (const slot of slots.filter((s) => s.weekday === start.weekday).sort((a, b) => a.startTime.localeCompare(b.startTime))) {
        if (slot.startTime <= covered && slot.endTime > covered) covered = slot.endTime;
    }
    return covered > start.time && covered >= end.time;
}

export const appointmentItemSchema = z.object({
    /** Al editar, el que ya tenía ese servicio del turno. */
    id: z.uuid().optional(),
    serviceId: z.uuid(),
    professionalId: z.uuid(),
    /** Sin duración o precio se usan los del servicio. */
    durationMinutes: serviceSchema.shape.durationMinutes.optional(),
    /** null es "a presupuestar". */
    price: serviceSchema.shape.price.optional(),
});
export type AppointmentItemInput = z.output<typeof appointmentItemSchema>;

const itemsSchema = z.array(appointmentItemSchema).min(1).max(20);

/** `confirm` acepta los choques con la agenda que se avisaron. */
export const createAppointmentSchema = z.object({
    clientId: z.uuid(),
    /** La hora del turno. La de cada servicio se calcula. */
    startAt: instantSchema,
    status: z.enum(['pending', 'confirmed']).default('pending'),
    notes: clientSchema.shape.notes.default(null),
    items: itemsSchema,
    confirm: z.boolean().default(false),
});
export type CreateAppointment = z.input<typeof createAppointmentSchema>;

/** Atender a alguien sin turno: empieza en el momento, y es lo único que admite no saber quién es. */
export const walkInSchema = createAppointmentSchema
    .pick({ items: true, confirm: true })
    .extend({ clientId: z.uuid().nullable() });
export type WalkIn = z.input<typeof walkInSchema>;

/** Un campo ausente no cambia; `items` reemplaza la lista entera. */
export const updateAppointmentSchema = z.object({
    clientId: z.uuid().optional(),
    startAt: instantSchema.optional(),
    notes: clientSchema.shape.notes.optional(),
    items: itemsSchema.optional(),
    /** Vuelve a confirmar uno cancelado o ausente, con los cambios. */
    recover: z.boolean().default(false),
    confirm: z.boolean().default(false),
});
export type UpdateAppointment = z.input<typeof updateAppointmentSchema>;

export const changeStatusSchema = z.object({
    status: z.enum(APPOINTMENT_STATUSES),
    confirm: z.boolean().default(false),
});
export type ChangeStatus = z.input<typeof changeStatusSchema>;

const MAX_RANGE_MS = 45 * 24 * 60 * 60 * 1000;

export const appointmentsQuerySchema = z
    .object({ from: instantSchema, to: instantSchema, professionalId: z.uuid().optional() })
    .refine(({ from, to }) => to > from && to.getTime() - from.getTime() <= MAX_RANGE_MS, {
        path: ['to'],
        message: 'El rango tiene que terminar después de empezar y durar hasta 45 días',
    });
export type AppointmentsQuery = z.output<typeof appointmentsQuerySchema>;

/** Alguien con quien se puede agendar, con su semana y lo que no trabaja en el rango pedido. */
export type TeamMember = {
    id: string;
    name: string;
    photoUrl: string | null;
    schedule: ScheduleSlot[];
    /** Las propias y las que cierran todo el negocio. */
    timeOff: { startAt: Date; endAt: Date; reason: string | null }[];
};

export type AgendaConflict = {
    type: 'overlap' | 'outside_schedule' | 'time_off';
    professionalId: string;
    /** Lo que ya ocupa el lugar; en `outside_schedule`, el servicio que se quiere agendar. */
    startAt: Date;
    endAt: Date;
    /** Con quién se pisa; null si es una atención sin cliente. */
    clientName?: string | null;
    /** El motivo de la ausencia. */
    reason?: string | null;
};

export type AppointmentView = {
    id: string;
    status: AppointmentStatus;
    source: AppointmentSource;
    startAt: Date;
    endAt: Date;
    notes: string | null;
    createdAt: Date;
    /** Quién lo cargó; null si no fue alguien del equipo. */
    createdByName: string | null;
    client: { id: string; name: string; phone: string | null } | null;
    items: {
        id: string;
        serviceId: string;
        serviceName: string;
        professionalId: string;
        professionalName: string;
        startAt: Date;
        endAt: Date;
        /** null es "a presupuestar"; no viene si lo atiende otra persona del equipo. */
        price?: number | null;
    }[];
    /** Solo al pedir un turno; en la agenda no viene. */
    works?: WorkView[];
};
