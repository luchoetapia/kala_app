import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
    PORT: z.coerce.number().default(3000),
    API_URL: z.url(),
    WEB_APP_ORIGIN: z.url(),
    DATABASE_URL: z.url(),
    BETTER_AUTH_SECRET: z.string().min(32),
    OPEN_SIGNUP: z.stringbool().default(false),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
    console.error('Variables de entorno inválidas:', z.flattenError(parsed.error).fieldErrors);
    process.exit(1);
}

export const env = parsed.data;
