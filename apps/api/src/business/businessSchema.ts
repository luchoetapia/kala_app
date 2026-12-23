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
