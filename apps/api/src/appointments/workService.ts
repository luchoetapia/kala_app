import { randomUUID } from 'node:crypto';

import {
    type CompleteAppointment,
    completeAppointmentSchema,
    type CompletedWork,
    MAX_PHOTOS,
    type Paginated,
    photoKindSchema,
    worksQuerySchema,
} from '@kala_app/shared';
import { z } from 'zod';

import { assertWritable } from '../access/assert.js';
import type { Ctx } from '../business/context.js';
import { ConflictError } from '../ConflictError.js';
import { withBusiness } from '../db/withBusiness.js';
import { replaceImage } from '../storage/replaceImage.js';
import { removeImage } from '../storage/storage.js';
import { findCommissions, saveAppointment } from './appointmentRepository.js';
import { getAppointment } from './appointmentService.js';
import { findOwnForUpdate, getViewer } from './viewer.js';
import { deletePhotos, deleteWorks, findWorks, listCompletedWorks, savePhoto, saveWork, toWorkViews } from './workRepository.js';

/** Quien administra el negocio ve todos; cada profesional, donde atendió, aunque ya esté inactivo. */
export async function getWorks(ctx: Ctx, query: z.input<typeof worksQuerySchema>): Promise<Paginated<CompletedWork>> {
    const filters = worksQuerySchema.parse(query);
    const found = await withBusiness(ctx.businessId, async (tx) => {
        const viewer = await getViewer(tx, ctx);
        return viewer === null ? null : listCompletedWorks(tx, filters, viewer === 'all' ? undefined : viewer);
    });
    // Los enlaces se piden afuera, como en la ficha del turno.
    return found ? { items: await toWorkViews(found.items), total: found.total } : { items: [], total: 0 };
}

/** Completa el turno, o corrige uno ya completado. null si el negocio no tiene ese turno o es de otra persona. */
export async function completeAppointment(ctx: Ctx, id: string, input: CompleteAppointment) {
    assertWritable(ctx);
    const appointmentId = z.uuid().parse(id);
    const { items, works, removedPhotoIds } = completeAppointmentSchema.parse(input);

    const removed = await withBusiness(ctx.businessId, async (tx) => {
        const current = await findOwnForUpdate(tx, await getViewer(tx, ctx), appointmentId);
        if (!current) return null;
        const saved = await findWorks(tx, appointmentId);
        const photos = saved.flatMap((work) => work.photos);

        const itemIds = current.items.map((item) => item.id);
        assertSame('items', items.map((item) => item.id), itemIds);
        assertSame('works', works.flatMap((work) => work.itemIds), itemIds);
        assertKnown('works', works.flatMap((work) => work.id ?? []), saved.map((work) => work.id));
        assertKnown('works', works.flatMap((work) => work.photoIds), photos.map((photo) => photo.id));

        const next = works.map((work) => ({ ...work, id: work.id ?? randomUUID() }));
        const completed = current.complete(
            items.map((item) => ({ ...item, workId: next.find((work) => work.itemIds.includes(item.id))!.id })),
            await findCommissions(tx, current.items.map((item) => item.professionalId)),
        );
        for (const work of next) await saveWork(tx, ctx.businessId, appointmentId, work);
        await saveAppointment(tx, ctx.businessId, completed);

        const isRemoved = (photo: { id: string }) => removedPhotoIds.includes(photo.id);
        await deletePhotos(tx, photos.filter(isRemoved).map((photo) => photo.id));
        for (const photo of photos.filter((photo) => !isRemoved(photo))) {
            // La que nadie nombró la subió otra persona mientras tanto: no se pierde aunque su trabajo ya no esté.
            const target =
                next.find((work) => work.photoIds.includes(photo.id)) ?? next.find((work) => work.id === photo.workId) ?? next[0]!;
            if (target.id !== photo.workId) await savePhoto(tx, ctx.businessId, { ...photo, workId: target.id });
        }
        await deleteWorks(tx, saved.filter((work) => !next.some(({ id }) => id === work.id)).map((work) => work.id));
        return photos.filter(isRemoved).map((photo) => photo.path);
    });
    if (!removed) return null;
    await Promise.all(removed.map((path) => removeImage(path, 'private')));
    return getAppointment(ctx, appointmentId);
}

/** Suma una foto a un trabajo de un turno completado. null si el negocio no tiene ese trabajo o es de otra persona. */
export async function addPhoto(ctx: Ctx, ids: { id: string; workId: string; kind: string }, body: unknown) {
    assertWritable(ctx);
    const { id: appointmentId, workId, kind } = z.object({ id: z.uuid(), workId: z.uuid(), kind: photoKindSchema }).parse(ids);
    return replaceImage(
        `${ctx.businessId}/works`,
        body ?? undefined,
        (path) =>
            withBusiness(ctx.businessId, async (tx) => {
                const appointment = await findOwnForUpdate(tx, await getViewer(tx, ctx), appointmentId);
                const works = appointment ? await findWorks(tx, appointmentId) : [];
                if (!works.some((work) => work.id === workId)) return null;
                if (appointment!.status !== 'completed') throw new ConflictError('invalid_status_change');
                const photos = works.flatMap((work) => work.photos);
                if (photos.length >= MAX_PHOTOS) throw new ConflictError('too_many_photos');
                const position = Math.max(-1, ...photos.map((photo) => photo.position)) + 1;
                const photo = { id: randomUUID(), workId, path: path!, kind, position };
                await savePhoto(tx, ctx.businessId, photo);
                return { previous: null, result: { id: photo.id } };
            }),
        'private',
    );
}

function reject(path: string, message: string): never {
    throw new z.ZodError([{ code: 'custom', path: [path], message, input: undefined }]);
}

function assertSame(path: string, ids: string[], expected: string[]) {
    if (ids.length !== expected.length || expected.some((id) => !ids.includes(id))) {
        reject(path, 'Tienen que estar todos los servicios del turno, una sola vez');
    }
}

function assertKnown(path: string, ids: string[], known: string[]) {
    if (new Set(ids).size !== ids.length || ids.some((id) => !known.includes(id))) reject(path, 'Hay datos que no son de este turno');
}
