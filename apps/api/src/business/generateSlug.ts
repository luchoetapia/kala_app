import { randomUUID } from 'node:crypto';

import { eq } from 'drizzle-orm';

import { db } from '../db/client.js';
import { businesses } from '../db/schema/auth.js';
import { slugSchema } from './businessSchema.js';

/** El nombre como subdominio; si no sirve o está ocupado, le suma unos caracteres al azar. */
export async function generateSlug(name: string) {
    const base = name
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, 35)
        .replace(/^-|-$/g, '');
    if (slugSchema.safeParse(base).success) {
        const taken = await db.select({ id: businesses.id }).from(businesses).where(eq(businesses.slug, base));
        if (!taken.length) return base;
    }
    return `${base || 'negocio'}-${randomUUID().slice(0, 4)}`;
}
