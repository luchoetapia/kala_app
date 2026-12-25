import { z } from 'zod';

import { hexColorSchema } from './business.js';

// Sin valores por defecto: al editar, un campo ausente no tiene que pisar lo guardado.
export const professionalSchema = z.object({
    name: z.string().trim().min(1).max(80),
    phone: z.string().trim().min(1).max(30).nullable(),
    /** La distingue en la agenda. */
    color: hexColorSchema,
    /** null es que no cobra comisión. */
    commissionPct: z.number().min(0).max(100).multipleOf(0.01).nullable(),
    isActive: z.boolean(),
});
export type ProfessionalValues = z.infer<typeof professionalSchema>;
