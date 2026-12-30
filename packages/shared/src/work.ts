import { z } from 'zod';

import { serviceSchema } from './service.js';

export const PHOTO_KINDS = ['before', 'after', 'other'] as const;
export type PhotoKind = (typeof PHOTO_KINDS)[number];
export const photoKindSchema = z.enum(PHOTO_KINDS);

/** Por turno, entre todos sus trabajos. */
export const MAX_PHOTOS = 20;

/** Holgado: al juntar trabajos se suman sus notas. */
export const MAX_WORK_NOTES = 10_000;

const idsSchema = z.array(z.uuid()).max(MAX_PHOTOS);

/** Sirve para completar un turno y para editar uno ya completado. Las fotos nuevas se suben después. */
export const completeAppointmentSchema = z.object({
    /** Todos los servicios del turno, con su precio final; null es "a definir". */
    items: z.array(z.object({ id: z.uuid(), price: serviceSchema.shape.price })).min(1).max(20),
    /** Entre todos cubren cada servicio una sola vez. */
    works: z
        .array(
            z.object({
                /** El que ya existía; sin esto, uno nuevo. */
                id: z.uuid().optional(),
                itemIds: z.array(z.uuid()).min(1).max(20),
                notes: z.string().trim().min(1).max(MAX_WORK_NOTES).nullable(),
                /** Las ya subidas que van en este trabajo. Una que no se nombra queda donde estaba. */
                photoIds: idsSchema.default([]),
            }),
        )
        .min(1)
        .max(20),
    removedPhotoIds: idsSchema.default([]),
});
export type CompleteAppointment = z.input<typeof completeAppointmentSchema>;

/** Las notas y fotos de uno o varios servicios de un turno. */
export type WorkView = {
    id: string;
    notes: string | null;
    /** Vacío si después se quitaron sus servicios del turno. */
    itemIds: string[];
    /** `url` vence en una hora; null si no se pudo generar. */
    photos: { id: string; kind: PhotoKind; url: string | null }[];
};
