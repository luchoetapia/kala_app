import { z } from 'zod';

import { pageSchema } from './pagination.js';

// Sin valores por defecto: al editar, un campo ausente no tiene que pisar lo guardado.
export const serviceSchema = z.object({
    name: z.string().trim().min(1).max(80),
    description: z.string().trim().min(1).max(500).nullable(),
    category: z.string().trim().min(1).max(60).nullable(),
    durationMinutes: z.int().positive().max(24 * 60),
    /** null es "a presupuestar"; 0 es gratis. */
    price: z.number().nonnegative().multipleOf(0.01).max(9_999_999_999).nullable(),
    isActive: z.boolean(),
    isBookableOnline: z.boolean(),
});
export type ServiceValues = z.infer<typeof serviceSchema>;

/** El guion es de mayor a menor. */
export const SERVICE_SORTS = ['name', '-name', 'price', '-price'] as const;
export type ServiceSort = (typeof SERVICE_SORTS)[number];

export const servicesQuerySchema = pageSchema.extend({
    /** Busca en el nombre y la descripción. */
    search: z.string().trim().max(100).default(''),
    sort: z.enum(SERVICE_SORTS).default('name'),
});
export type ServicesQuery = z.infer<typeof servicesQuerySchema>;
