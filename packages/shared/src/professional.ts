import { z } from 'zod';

import { pageSchema } from './pagination.js';

// Sin valores por defecto: al editar, un campo ausente no tiene que pisar lo guardado.
export const professionalSchema = z.object({
    name: z.string().trim().min(1).max(80),
    phone: z.string().trim().min(1).max(30).nullable(),
    /** null es que no cobra comisión. */
    commissionPct: z.number().min(0).max(100).multipleOf(0.01).nullable(),
    isActive: z.boolean(),
});
export type ProfessionalValues = z.infer<typeof professionalSchema>;

/** Hora local del negocio, como HH:MM. */
const timeSchema = z.iso.time({ precision: -1 });

export const scheduleSlotSchema = z
    .object({
        /** 1 es lunes y 7 es domingo. */
        weekday: z.int().min(1).max(7),
        startTime: timeSchema,
        endTime: timeSchema,
    })
    .refine((slot) => slot.endTime > slot.startTime, 'La franja tiene que terminar después de empezar');
export type ScheduleSlot = z.infer<typeof scheduleSlotSchema>;

const overlap = (a: ScheduleSlot, b: ScheduleSlot) =>
    a.weekday === b.weekday && a.startTime < b.endTime && b.startTime < a.endTime;

/** La semana completa de una profesional. */
export const scheduleSchema = z
    .array(scheduleSlotSchema)
    .max(50)
    .refine((slots) => !slots.some((slot, i) => slots.slice(i + 1).some((other) => overlap(slot, other))), 'Hay franjas que se pisan');

// Por JSON llega como texto; al editar ya es Date.
export const instantSchema = z.union([z.date(), z.iso.datetime({ offset: true }).transform((value) => new Date(value))]);

export const timeOffSchema = z
    .object({
        /** null cierra todo el negocio. */
        professionalId: z.uuid().nullable(),
        startAt: instantSchema,
        /** Ese instante ya está libre: unas vacaciones hasta el 20 terminan el 21 a las 00:00. */
        endAt: instantSchema,
        reason: z.string().trim().min(1).max(200).nullable(),
    })
    .refine((timeOff) => timeOff.endAt > timeOff.startAt, 'La ausencia tiene que terminar después de empezar');
export type TimeOffValues = z.infer<typeof timeOffSchema>;

/** Con qué usuario entra a la app: el de quien lo carga, o el del email indicado. */
export const professionalAccessSchema = z.discriminatedUnion('type', [
    z.object({ type: z.literal('me') }),
    z.object({ type: z.literal('email'), email: z.string().trim().toLowerCase().max(120).pipe(z.email()) }),
]);
export type ProfessionalAccess = z.infer<typeof professionalAccessSchema>;

/** Lo que se guarda desde el formulario, todo junto. Nace activo. */
export const createProfessionalSchema = professionalSchema.omit({ isActive: true }).extend({
    schedule: scheduleSchema,
    access: professionalAccessSchema.optional(),
});
export type CreateProfessional = z.input<typeof createProfessionalSchema>;

/** Un campo ausente no cambia; `schedule` reemplaza la semana entera. */
export const updateProfessionalSchema = professionalSchema.extend({
    schedule: scheduleSchema,
    access: professionalAccessSchema,
}).partial();
export type UpdateProfessional = z.input<typeof updateProfessionalSchema>;

/** El guion es de la Z a la A. */
export const PROFESSIONAL_SORTS = ['name', '-name'] as const;

export const professionalsQuerySchema = pageSchema.extend({
    /** Busca en el nombre y el teléfono. */
    search: z.string().trim().max(100).default(''),
    status: z.enum(['all', 'active', 'inactive']).default('all'),
    /** Días separados por coma, como 1,3. Trae a quienes atienden todos esos días. */
    weekdays: z
        .string()
        .default('')
        .transform((days) => (days ? days.split(',').map(Number) : []))
        .pipe(z.array(z.int().min(1).max(7)).max(7)),
    sort: z.enum(PROFESSIONAL_SORTS).default('name'),
});
export type ProfessionalsQuery = z.output<typeof professionalsQuerySchema>;
