import type { PhotoKind, WorkView } from '@kala_app/shared';
import { asc, eq, inArray } from 'drizzle-orm';

import { appointmentItems, workPhotos, works } from '../db/schema/appointments.js';
import type { Tx } from '../db/withBusiness.js';
import { signedUrls } from '../storage/storage.js';

// Reciben la transacción de withBusiness: RLS filtra por negocio.

export type WorkPhoto = { id: string; workId: string; path: string; kind: PhotoKind; position: number };
export type Work = { id: string; notes: string | null; itemIds: string[]; photos: WorkPhoto[] };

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
    const photos = await tx
        .select({
            id: workPhotos.id,
            workId: workPhotos.workId,
            path: workPhotos.path,
            kind: workPhotos.kind,
            position: workPhotos.position,
        })
        .from(workPhotos)
        .where(inArray(workPhotos.workId, rows.map(({ id }) => id)))
        .orderBy(asc(workPhotos.position), asc(workPhotos.createdAt), asc(workPhotos.id));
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
        }));
}

/** La ruta de una foto no sale de la API: se ve con un enlace que vence. */
export async function toWorkViews(found: Work[]): Promise<WorkView[]> {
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

/** Ya sin servicios ni fotos. */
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
