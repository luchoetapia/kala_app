import { z } from 'zod';

/** Llega como texto en la URL, por eso convierte. */
export const pageSchema = z.object({
    page: z.coerce.number().int().positive().default(1),
    pageSize: z.coerce.number().int().positive().max(100).default(20),
});
export type Page = z.infer<typeof pageSchema>;

/** `total` cuenta todas las páginas. */
export type Paginated<T> = { items: T[]; total: number };
