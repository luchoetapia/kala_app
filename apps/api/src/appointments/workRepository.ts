import type { PhotoKind, SupplyView, WorksQuery, WorkView } from '@kala_app/shared';
import { and, asc, count, desc, eq, inArray, max, min, or, sql } from 'drizzle-orm';

import { plain } from '../db/plain.js';
import { appointmentItems, appointments, workPhotos, works } from '../db/schema/appointments.js';
import { clients } from '../db/schema/clients.js';
import { professionals } from '../db/schema/professional.js';
import { services } from '../db/schema/services.js';
import type { Tx } from '../db/withBusiness.js';
import { findSupplies } from '../stock/supplyRepository.js';
import { signedUrls } from '../storage/storage.js';

// Reciben la transacción de withBusiness: RLS filtra por negocio.

export type WorkPhoto = { id: string; workId: string; path: string; kind: PhotoKind; position: number };
export type Work = { id: string; notes: string | null; itemIds: string[]; photos: WorkPhoto[]; supplies: SupplyView[] };

function findPhotos(tx: Tx, workIds: string[]): Promise<WorkPhoto[]> {
    return tx
        .select({
            id: workPhotos.id,
            workId: workPhotos.workId,
            path: workPhotos.path,
            kind: workPhotos.kind,
            position: workPhotos.position,
        })
        .from(workPhotos)
        .where(inArray(workPhotos.workId, workIds))
        .orderBy(asc(workPhotos.position), asc(workPhotos.createdAt), asc(workPhotos.id));
}

export async function findWorks(tx: Tx, appointmentId: string): Promise<Work[]> {
    const rows = await tx
        .select({ id: works.id, notes: works.notes })
        .from(works)
        .where(eq(works.appointmentId, appointmentId))
        .orderBy(asc(works.createdAt), asc(works.id));
    if (!rows.length) return [];
    const items = await tx
        .select({ id: appointmentItems.id, workId: appointmentItems.workId })
        .from(appointmentItems)
        .where(eq(appointmentItems.appointmentId, appointmentId))
        .orderBy(asc(appointmentItems.startAt));
    const workIds = rows.map(({ id }) => id);
    const photos = await findPhotos(tx, workIds);
    const supplies = await suppliesByWork(tx, workIds);
    // En el orden en que se hicieron; al final, los que se quedaron sin servicios.
    const position = (work: { id: string }) => {
        const index = items.findIndex(({ workId }) => workId === work.id);
        return index < 0 ? items.length : index;
    };
    return rows
        .sort((a, b) => position(a) - position(b))
        .map((work) => ({
            ...work,
            itemIds: items.filter(({ workId }) => workId === work.id).map(({ id }) => id),
            photos: photos.filter(({ workId }) => workId === work.id),
            supplies: supplies(work.id),
        }));
}

async function suppliesByWork(tx: Tx, workIds: string[]) {
    const found = await findSupplies(tx, workIds);
    return (id: string): SupplyView[] => found.filter(({ workId }) => workId === id).map(({ workId, ...supply }) => supply);
}

/** Los de turnos completados, del más nuevo al más viejo. Con `ownerId`, solo donde atendió esa persona. */
export async function listCompletedWorks(
    tx: Tx,
    { page, pageSize, search, clientId, professionalId, serviceId }: WorksQuery,
    ownerId?: string,
) {
    // Profesional y servicio tienen que coincidir en el mismo servicio del trabajo, no en dos distintos.
    const matches = and(
        professionalId ? eq(appointmentItems.professionalId, professionalId) : undefined,
        serviceId ? eq(appointmentItems.serviceId, serviceId) : undefined,
    );
    const startAt = min(appointmentItems.startAt);
    const found = tx
        .select({
            id: works.id,
            appointmentId: works.appointmentId,
            notes: works.notes,
            isPast: sql<boolean>`${appointments.source} = 'past'`.as('is_past'),
            clientId: sql<string | null>`${clients.id}`.as('client_id'),
            clientName: sql<string | null>`${clients.name}`.as('client_name'),
            startAt: startAt.as('start_at'),
            endAt: max(appointmentItems.endAt).as('end_at'),
        })
        .from(works)
        .innerJoin(appointments, and(eq(appointments.businessId, works.businessId), eq(appointments.id, works.appointmentId)))
        // Deja afuera a los que se quedaron sin servicios.
        .innerJoin(appointmentItems, and(eq(appointmentItems.businessId, works.businessId), eq(appointmentItems.workId, works.id)))
        .leftJoin(clients, and(eq(clients.businessId, appointments.businessId), eq(clients.id, appointments.clientId)))
        .where(
            and(
                eq(appointments.status, 'completed'),
                clientId ? eq(appointments.clientId, clientId) : undefined,
                search
                    ? or(
                        sql`strpos(${plain(clients.name)}, ${plain(search)}) > 0`,
                        sql`strpos(${plain(works.notes)}, ${plain(search)}) > 0`,
                    )
                    : undefined,
            ),
        )
        .groupBy(works.businessId, works.id, appointments.businessId, appointments.id, clients.businessId, clients.id)
        .having(
            and(
                ownerId ? sql`bool_or(${eq(appointmentItems.professionalId, ownerId)})` : undefined,
                matches && sql`bool_or(${matches})`,
            ),
        )
        .as('found');

    const [counted] = await tx.select({ total: count() }).from(found);
    const rows = await tx
        .select()
        .from(found)
        // El id desempata, para que ninguno se repita ni falte entre páginas.
        .orderBy(desc(found.startAt), asc(found.id))
        .limit(pageSize)
        .offset((page - 1) * pageSize);
    const workIds = rows.map(({ id }) => id);
    const photos = await findPhotos(tx, workIds);
    const supplies = await suppliesByWork(tx, workIds);
    // Los del turno entero, para saber si lo comparte con alguien más.
    const items = await tx
        .select({
            appointmentId: appointmentItems.appointmentId,
            workId: appointmentItems.workId,
            professionalId: appointmentItems.professionalId,
            id: appointmentItems.id,
            serviceName: services.name,
            professionalName: professionals.name,
            price: appointmentItems.price,
        })
        .from(appointmentItems)
        .innerJoin(services, and(eq(services.businessId, appointmentItems.businessId), eq(services.id, appointmentItems.serviceId)))
        .innerJoin(
            professionals,
            and(eq(professionals.businessId, appointmentItems.businessId), eq(professionals.id, appointmentItems.professionalId)),
        )
        .where(inArray(appointmentItems.appointmentId, rows.map((row) => row.appointmentId)))
        .orderBy(asc(appointmentItems.startAt), asc(appointmentItems.id));

    return {
        total: counted!.total,
        items: rows.map(({ clientId, clientName, ...row }) => ({
            id: row.id,
            appointmentId: row.appointmentId,
            notes: row.notes,
            startAt: row.startAt!,
            endAt: row.endAt!,
            isPast: row.isPast,
            client: clientId === null ? null : { id: clientId, name: clientName! },
            isShared: !!ownerId && items.some((item) => item.appointmentId === row.appointmentId && item.professionalId !== ownerId),
            items: items
                .filter(({ workId }) => workId === row.id)
                .map(({ id, serviceName, professionalName, professionalId, price }) => ({
                    id,
                    serviceName,
                    professionalName,
                    ...((!ownerId || professionalId === ownerId) && { price }),
                })),
            photos: photos.filter(({ workId }) => workId === row.id),
            supplies: supplies(row.id),
        })),
    };
}

/** La ruta de una foto no sale de la API: se ve con un enlace que vence. */
export async function toWorkViews<T extends { photos: WorkPhoto[] }>(
    found: T[],
): Promise<(Omit<T, 'photos'> & Pick<WorkView, 'photos'>)[]> {
    const urls = await signedUrls(found.flatMap(({ photos }) => photos.map(({ path }) => path)));
    return found.map(({ photos, ...work }) => ({
        ...work,
        photos: photos.map(({ id, kind, path }) => ({ id, kind, url: urls.get(path) ?? null })),
    }));
}

export async function saveWork(tx: Tx, businessId: string, appointmentId: string, { id, notes }: Pick<Work, 'id' | 'notes'>) {
    await tx
        .insert(works)
        .values({ businessId, id, appointmentId, notes })
        .onConflictDoUpdate({ target: [works.businessId, works.id], set: { notes } });
}

/** Ya sin servicios, fotos ni insumos. */
export async function deleteWorks(tx: Tx, ids: string[]) {
    await tx.delete(works).where(inArray(works.id, ids));
}

export async function savePhoto(tx: Tx, businessId: string, { id, workId, path, kind, position }: WorkPhoto) {
    await tx
        .insert(workPhotos)
        .values({ businessId, id, workId, path, kind, position })
        .onConflictDoUpdate({ target: [workPhotos.businessId, workPhotos.id], set: { workId, position } });
}

export async function deletePhotos(tx: Tx, ids: string[]) {
    await tx.delete(workPhotos).where(inArray(workPhotos.id, ids));
}
