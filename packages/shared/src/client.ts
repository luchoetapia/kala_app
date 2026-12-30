import { z } from 'zod';

import type { CustomValues, CustomValuesChange } from './customField.js';
import { pageSchema } from './pagination.js';
import { normalizePhone } from './phone.js';

// Febrero con 29: el cumpleaños no lleva año.
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** El último día de ese mes; sin mes, 31. */
export const lastDayOf = (month: number | null) => (month ? DAYS_IN_MONTH[month - 1]! : 31);

// Sin valores por defecto: al editar, un campo ausente no tiene que pisar lo guardado.
export const clientSchema = z
    .object({
        name: z.string().trim().min(1).max(80),
        phone: z
            .string()
            .max(30)
            .refine((phone) => normalizePhone(phone) !== null)
            .transform((phone) => normalizePhone(phone)!)
            .nullable(),
        email: z.string().trim().toLowerCase().max(120).pipe(z.email()).nullable(),
        birthDay: z.int().positive().nullable(),
        birthMonth: z.int().min(1).max(12).nullable(),
        notes: z.string().trim().min(1).max(2000).nullable(),
        acceptsReminders: z.boolean(),
        isArchived: z.boolean(),
    })
    .refine(
        ({ birthDay, birthMonth }) =>
            birthDay === null || birthMonth === null ? birthDay === birthMonth : birthDay <= lastDayOf(birthMonth),
        { path: ['birthDay'] },
    );
export type ClientValues = z.infer<typeof clientSchema>;

export type Client = ClientValues & { id: string; customValues: CustomValues };
/** Nace sin archivar. */
export type CreateClient = Omit<ClientValues, 'isArchived'> & { customValues?: CustomValuesChange };
/** Un campo ausente no cambia. */
export type UpdateClient = Partial<ClientValues> & { customValues?: CustomValuesChange };

/** `recent` es del último cargado al primero; el guion, de la Z a la A. */
export const CLIENT_SORTS = ['name', '-name', 'recent'] as const;

export const clientsQuerySchema = pageSchema.extend({
    /** Busca en el nombre y el teléfono. */
    search: z.string().trim().max(100).default(''),
    status: z.enum(['active', 'archived', 'all']).default('active'),
    sort: z.enum(CLIENT_SORTS).default('name'),
});
export type ClientsQuery = z.output<typeof clientsQuerySchema>;
