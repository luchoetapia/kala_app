import type { Page, Paginated } from '@kala_app/shared';
import { asc, eq } from 'drizzle-orm';

import { services } from '../db/schema/services.js';
import type { Tx } from '../db/withBusiness.js';
import { Service } from './Service.js';

// Reciben la transacción de withBusiness: RLS filtra por negocio.

export async function listServices(tx: Tx, { page, pageSize }: Page): Promise<Paginated<Service>> {
    const rows = await tx
        .select()
        .from(services)
        // El id desempata: sin él, dos servicios con el mismo nombre podrían repetirse o faltar entre páginas.
        .orderBy(asc(services.category), asc(services.name), asc(services.id))
        .limit(pageSize)
        .offset((page - 1) * pageSize);
    return { items: rows.map((row) => new Service(row.id, row)), total: await tx.$count(services) };
}

export async function findService(tx: Tx, id: string) {
    const [row] = await tx.select().from(services).where(eq(services.id, id));
    return row ? new Service(row.id, row) : null;
}

export async function saveService(tx: Tx, businessId: string, service: Service) {
    const { id, ...values } = service;
    await tx
        .insert(services)
        .values({ businessId, id, ...values })
        .onConflictDoUpdate({ target: [services.businessId, services.id], set: values });
}
