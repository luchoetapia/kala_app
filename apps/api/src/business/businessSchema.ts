import { hexColorSchema, INDUSTRIES } from '@kala_app/shared';
import { z } from 'zod';

const RESERVED = ['app', 'api', 'www', 'admin', 'mail', 'static', 'kala', 'cala'];

// El slug es el subdominio público del negocio.
export const slugSchema = z
    .string()
    .min(3)
    .max(40)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Solo minúsculas, números y guiones simples')
    .refine((slug) => !RESERVED.includes(slug), 'Ese subdominio está reservado');

export const timezoneSchema = z.string().refine((timeZone) => {
    try {
        new Intl.DateTimeFormat('es-AR', { timeZone });
        return true;
    } catch {
        return false;
    }
}, 'Zona horaria desconocida');

export const DEFAULT_TIMEZONE = 'America/Argentina/Buenos_Aires';

/** Lo que la dueña puede cargar o editar. Un color en null vuelve a los de Cala. */
export const businessFieldsSchema = z.object({
    name: z.string().trim().min(1).max(80).optional(),
    slug: slugSchema.optional(),
    timezone: timezoneSchema.optional(),
    industries: z.array(z.enum(INDUSTRIES)).max(INDUSTRIES.length).optional(),
    primaryColor: hexColorSchema.nullish(),
    secondaryColor: hexColorSchema.nullish(),
    // Se sube aparte. Con una ruta ajena, al cambiarlo se borraría el archivo de otro negocio.
    logo: z.undefined().optional(),
});
