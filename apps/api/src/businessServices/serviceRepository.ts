import type { Paginated, ServiceSort, ServicesQuery } from '@kala_app/shared';
import { asc, desc, eq, isNotNull, or, type SQL, sql, type SQLWrapper } from 'drizzle-orm';

import { services } from '../db/schema/services.js';
import type { Tx } from '../db/withBusiness.js';
import { Service } from './Service.js';

// Reciben la transacción de withBusiness: RLS filtra por negocio.

/** Sin mayúsculas ni tildes, para buscar y ordenar. */
const plain = (text: SQLWrapper | string) =>
    sql`translate(lower(${text}), 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunaeiouun')`;

// Los servicios a presupuestar no tienen precio: van al final en los dos sentidos.
const ORDER: Record<ServiceSort, SQL[]> = {
    name: [asc(plain(services.name))],
    '-name': [desc(plain(services.name))],
    price: [sql`${services.price} asc nulls last`, asc(plain(services.name))],
    '-price': [sql`${services.price} desc nulls last`, asc(plain(services.name))],
};

export async function listServices(tx: Tx, { page, pageSize, search, sort }: ServicesQuery): Promise<Paginated<Service>> {
    const matches = search
        ? or(...[services.name, services.description].map((column) => sql`strpos(${plain(column)}, ${plain(search)}) > 0`))
        : undefined;
    const rows = await tx
        .select()
        .from(services)
        .where(matches)
        // El id desempata: sin él, dos servicios con el mismo nombre podrían repetirse o faltar entre páginas.
        .orderBy(...ORDER[sort], asc(services.id))
        .limit(pageSize)
        .offset((page - 1) * pageSize);
    return { items: rows.map((row) => new Service(row.id, row)), total: await tx.$count(services, matches) };
}

/** Las que ya usa el negocio, para sugerirlas al cargar un servicio. */
export async function listCategories(tx: Tx) {
    const rows = await tx
        .selectDistinct({ category: services.category })
        .from(services)
        .where(isNotNull(services.category))
        .orderBy(asc(services.category));
    return rows.map((row) => row.category!);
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
