import 'dotenv/config';
import { z } from 'zod';

// Una variable vacía en .env cuenta como ausente.
const optional = z.string().optional().transform((v) => v || undefined);
const bothOrNeither = (id?: string, secret?: string) => !id === !secret;

const schema = z.object({
    NODE_ENV: z.string().default('development'),
    PORT: z.coerce.number().default(3000),
    API_URL: z.url(),
    WEB_APP_ORIGIN: z.url(),
    DATABASE_URL: z.url(),
    BETTER_AUTH_SECRET: z.string().min(32),
    OPEN_SIGNUP: z.stringbool().default(false),
    GOOGLE_CLIENT_ID: optional,
    GOOGLE_CLIENT_SECRET: optional,
    FACEBOOK_CLIENT_ID: optional,
    FACEBOOK_CLIENT_SECRET: optional,
    CLIENT_IP_HEADER: optional,
    SUPABASE_URL: z.url(),
    SUPABASE_SECRET_KEY: z.string().min(1),
    SUPABASE_BUCKET: z.string().min(1),
    SUPABASE_PRIVATE_BUCKET: z.string().min(1),
})
    .refine((e) => bothOrNeither(e.GOOGLE_CLIENT_ID, e.GOOGLE_CLIENT_SECRET), {
        path: ['GOOGLE_CLIENT_SECRET'],
        error: 'Google necesita el id y el secreto',
    })
    .refine((e) => bothOrNeither(e.FACEBOOK_CLIENT_ID, e.FACEBOOK_CLIENT_SECRET), {
        path: ['FACEBOOK_CLIENT_SECRET'],
        error: 'Facebook necesita el id y el secreto',
    })
    .refine((e) => e.NODE_ENV !== 'production' || e.CLIENT_IP_HEADER, {
        path: ['CLIENT_IP_HEADER'],
        error: 'En producción hace falta el encabezado donde el hosting pone la IP real',
    });

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
    console.error('Variables de entorno inválidas:', z.flattenError(parsed.error).fieldErrors);
    process.exit(1);
}

export const env = parsed.data;
