import { z } from 'zod';

// Sin valores por defecto: al editar, un campo ausente no tiene que pisar lo guardado.
export const serviceSchema = z.object({
    name: z.string().trim().min(1).max(80),
    category: z.string().trim().min(1).max(60).nullable(),
    durationMinutes: z.int().positive().max(24 * 60),
    /** null es "a presupuestar"; 0 es gratis. */
    price: z.number().nonnegative().multipleOf(0.01).max(9_999_999_999).nullable(),
    isActive: z.boolean(),
    isBookableOnline: z.boolean(),
});
export type ServiceValues = z.infer<typeof serviceSchema>;
