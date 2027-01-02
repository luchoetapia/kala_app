import { randomUUID } from 'node:crypto';

import {
    type CompleteAppointment,
    completeAppointmentSchema,
    type CompletedWork,
    MAX_PHOTOS,
    type Paginated,
    type PastWork,
    pastWorkSchema,
    photoKindSchema,
    worksQuerySchema,
} from '@kala_app/shared';
import { z } from 'zod';

import { assertWritable } from '../access/assert.js';
import type { Ctx } from '../business/context.js';
import { getToday } from '../business/getToday.js';
import { ConflictError } from '../ConflictError.js';
import { withBusiness } from '../db/withBusiness.js';
import { moveAllSupplies } from '../stock/supplyRepository.js';
import { saveSupplies } from '../stock/supplyService.js';
import { replaceImage } from '../storage/replaceImage.js';
import { removeImage } from '../storage/storage.js';
import { Appointment } from './Appointment.js';
import { findCommissions, findPastNoon, saveAppointment } from './appointmentRepository.js';
import { assertClientAvailable, buildItems, getAppointment } from './appointmentService.js';
import { assertAllOwn, findOwnForUpdate, getViewer } from './viewer.js';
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

        if (current.source === 'past' && works.some((work) => work.supplies?.length)) {
            reject('works', 'Los trabajos de antes no descuentan stock');
        }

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

        const supplies = saved.flatMap((work) => work.supplies.map((supply) => ({ ...supply, workId: work.id })));
        await saveSupplies(tx, ctx, supplies, next, await getToday(tx, ctx.businessId, current.startAt));
        const gone = saved.filter((work) => !next.some(({ id }) => id === work.id)).map((work) => work.id);
        await moveAllSupplies(tx, gone, next[0]!.id);
        await deleteWorks(tx, gone);
        return photos.filter(isRemoved).map((photo) => photo.path);
    });
    if (!removed) return null;
    await Promise.all(removed.map((path) => removeImage(path, 'private')));
    return getAppointment(ctx, appointmentId);
}

/** Suma a la cartera un trabajo de antes: un turno ya completado que no pasa por la agenda ni genera comisión. */
export async function createPastWork(ctx: Ctx, input: PastWork) {
    assertWritable(ctx);
    const { clientId, date, items, notes } = pastWorkSchema.parse(input);
    const id = await withBusiness(ctx.businessId, async (tx) => {
        assertAllOwn(await getViewer(tx, ctx), items);
        const startAt = (await findPastNoon(tx, ctx.businessId, date)) ?? reject('date', 'Tiene que ser un día que ya pasó');
        if (clientId) await assertClientAvailable(tx, clientId);
        const appointment = Appointment.create({
            clientId,
            status: 'confirmed',
            source: 'past',
            notes: null,
            createdBy: ctx.userId,
            items: await buildItems(tx, startAt, items, []),
        });
        const work = { id: randomUUID(), notes };
        await saveAppointment(tx, ctx.businessId, appointment);
        await saveWork(tx, ctx.businessId, appointment.id, work);
        // Sin porcentajes: lo que se le pagó por eso a cada quien es anterior a usar Cala.
        const completed = appointment.complete(appointment.items.map((item) => ({ ...item, workId: work.id })), new Map());
        await saveAppointment(tx, ctx.businessId, completed);
        return appointment.id;
    });
    return (await getAppointment(ctx, id))!;
}

/** Borra un trabajo de antes con sus notas y fotos. false si el negocio no lo tiene o es de otra persona. */
export async function removePastWork(ctx: Ctx, ids: { id: string; workId: string }) {
    assertWritable(ctx);
    const { id: appointmentId, workId } = z.object({ id: z.uuid(), workId: z.uuid() }).parse(ids);
    const photos = await withBusiness(ctx.businessId, async (tx) => {
        const current = await findOwnForUpdate(tx, await getViewer(tx, ctx), appointmentId);
        const work = current && (await findWorks(tx, appointmentId)).find(({ id }) => id === workId);
        if (!work) return null;
        await saveAppointment(tx, ctx.businessId, current.removeWork(workId));
        await deletePhotos(tx, work.photos.map(({ id }) => id));
        await deleteWorks(tx, [workId]);
        return work.photos;
    });
    if (!photos) return false;
    await Promise.all(photos.map(({ path }) => removeImage(path, 'private')));
    return true;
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
