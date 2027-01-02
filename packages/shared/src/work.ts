import { z } from 'zod';

import { pageSchema } from './pagination.js';
import { serviceSchema } from './service.js';
import { supplySchema, type SupplyView } from './stock.js';

export const PHOTO_KINDS = ['before', 'after', 'other'] as const;
export type PhotoKind = (typeof PHOTO_KINDS)[number];
export const photoKindSchema = z.enum(PHOTO_KINDS);

/** Por turno, entre todos sus trabajos. */
export const MAX_PHOTOS = 20;

/** Holgado: al juntar trabajos se suman sus notas. */
export const MAX_WORK_NOTES = 10_000;

const workNotesSchema = z.string().trim().min(1).max(MAX_WORK_NOTES).nullable();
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
                notes: workNotesSchema,
                /** Las ya subidas que van en este trabajo. Una que no se nombra queda donde estaba. */
                photoIds: idsSchema.default([]),
                /** Todos los de este trabajo: los que ya no se nombran vuelven al stock. Sin la lista, no cambian. */
                supplies: z.array(supplySchema).max(30).optional(),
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
    supplies: SupplyView[];
};

/** Un trabajo que ya se hizo, para sumarlo a la cartera. Las fotos se suben después. */
export const pastWorkSchema = z.object({
    clientId: z.uuid().nullable(),
    /** El día del negocio, hasta hoy. */
    date: z.iso.date(),
    items: z
        .array(z.object({ serviceId: z.uuid(), professionalId: z.uuid(), price: serviceSchema.shape.price.default(null) }))
        .min(1)
        .max(20),
    notes: workNotesSchema.default(null),
});
export type PastWork = z.input<typeof pastWorkSchema>;

export const worksQuerySchema = pageSchema.extend({
    /** Busca en el nombre del cliente y las notas. */
    search: z.string().trim().max(100).default(''),
    clientId: z.uuid().optional(),
    /** Con `serviceId`, los que esa persona hizo de ese servicio. */
    professionalId: z.uuid().optional(),
    serviceId: z.uuid().optional(),
});
export type WorksQuery = z.output<typeof worksQuerySchema>;

/** Un trabajo de un turno completado, para el listado de todos. */
export type CompletedWork = Omit<WorkView, 'itemIds'> & {
    appointmentId: string;
    /** De sus servicios: el turno puede tener más. */
    startAt: Date;
    endAt: Date;
    client: { id: string; name: string } | null;
    /** El turno tiene servicios de otra persona del equipo: quien lo mira no lo puede modificar. */
    isShared: boolean;
    /** Se cargó para la cartera: no está en la agenda y su hora no es real. */
    isPast: boolean;
    items: {
        id: string;
        serviceName: string;
        professionalName: string;
        /** null es "a definir"; no viene si lo atendió otra persona del equipo. */
        price?: number | null;
    }[];
};
