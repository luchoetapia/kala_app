import { randomUUID } from 'node:crypto';

import {
    type AppointmentItemInput,
    type AppointmentSource,
    appointmentsQuerySchema,
    type AppointmentView,
    chainItems,
    type CreateAppointment,
    createAppointmentSchema,
} from '@kala_app/shared';
import { z } from 'zod';

import { AccessError, assertWritable } from '../access/assert.js';
import type { Ctx } from '../business/context.js';
import { ConflictError } from '../ConflictError.js';
import { type Tx, withBusiness } from '../db/withBusiness.js';
import { findAgendaConflicts, lockAgendas } from './agendaConflicts.js';
import { Appointment, type AppointmentItem } from './Appointment.js';
import {
    countActiveProfessionals,
    findActiveServices,
    findAppointmentView,
    findOwnProfessionalId,
    isClientAvailable,
    listAppointments,
    listTeam,
    saveAppointment,
} from './appointmentRepository.js';

// Cada profesional ve los turnos donde atiende y modifica solo los que son enteros suyos. Quien administra el negocio, todos.

/** `all` es quien administra el negocio; si no, su ficha, o null si es del equipo y no atiende. */
async function getViewer(tx: Tx, { role, userId }: Ctx) {
    return role === 'owner' ? 'all' : await findOwnProfessionalId(tx, userId);
}
type Viewer = Awaited<ReturnType<typeof getViewer>>;

const attends = (viewer: Viewer, items: { professionalId: string }[]) =>
    viewer === 'all' || items.some((item) => item.professionalId === viewer);

function assertAllOwn(viewer: Viewer, items: { professionalId: string }[]) {
    if (viewer !== 'all' && items.some((item) => item.professionalId !== viewer)) throw new AccessError('not_your_appointment');
}

/** Saca lo que esa persona no puede ver: precios ajenos y, si está inactiva, el teléfono del cliente. */
function visibleTo(viewer: Viewer, { isDeactivated }: Ctx, view: AppointmentView): AppointmentView {
    return {
        ...view,
        client: view.client && { ...view.client, phone: isDeactivated ? null : view.client.phone },
        items: view.items.map(({ price, ...item }) =>
            viewer === 'all' || item.professionalId === viewer ? { ...item, price } : item,
        ),
    };
}

export async function getAppointments(ctx: Ctx, query: z.input<typeof appointmentsQuerySchema>) {
    const filters = appointmentsQuerySchema.parse(query);
    return withBusiness(ctx.businessId, async (tx) => {
        const viewer = await getViewer(tx, ctx);
        if (viewer === null || (viewer !== 'all' && (filters.professionalId ?? viewer) !== viewer)) return [];
        const views = await listAppointments(tx, viewer === 'all' ? filters : { ...filters, professionalId: viewer });
        return views.map((view) => visibleTo(viewer, ctx, view));
    });
}

/** Con quién se puede agendar. */
export async function getTeam(ctx: Ctx) {
    return withBusiness(ctx.businessId, async (tx) => {
        const viewer = await getViewer(tx, ctx);
        if (viewer === null) return [];
        return listTeam(tx, viewer === 'all' ? undefined : viewer);
    });
}

/** null si el negocio no tiene ese turno o es de otra persona. */
export async function getAppointment(ctx: Ctx, id: string) {
    const appointmentId = z.uuid().parse(id);
    return withBusiness(ctx.businessId, async (tx) => {
        const viewer = await getViewer(tx, ctx);
        const view = await findAppointmentView(tx, appointmentId);
        return view && attends(viewer, view.items) ? visibleTo(viewer, ctx, view) : null;
    });
}

export async function createAppointment(ctx: Ctx, input: CreateAppointment, source: AppointmentSource = 'panel') {
    assertWritable(ctx);
    const { startAt, items, confirm, ...values } = createAppointmentSchema.parse(input);
    return withBusiness(ctx.businessId, async (tx) => {
        const viewer = await getViewer(tx, ctx);
        assertAllOwn(viewer, items);
        await lockAgendas(tx, ctx.businessId, items.map((item) => item.professionalId));
        await assertClientAvailable(tx, values.clientId);
        const appointment = Appointment.create({
            ...values,
            source,
            createdBy: ctx.userId,
            items: await buildItems(tx, startAt, items, []),
        });
        if (!confirm) await assertFree(tx, ctx.businessId, appointment.id, appointment.items);
        await saveAppointment(tx, ctx.businessId, appointment);
        return visibleTo(viewer, ctx, (await findAppointmentView(tx, appointment.id))!);
    });
}

async function assertClientAvailable(tx: Tx, clientId: string) {
    if (!(await isClientAvailable(tx, clientId))) throw new ConflictError('client_unavailable');
}

async function assertFree(tx: Tx, businessId: string, appointmentId: string, items: AppointmentItem[]) {
    const conflicts = await findAgendaConflicts(tx, businessId, appointmentId, items);
    if (conflicts.length) throw new ConflictError('needs_confirmation', { conflicts });
}

/**
 * Los servicios con su horario. Lo que ya estaba en el turno conserva su duración y su precio, y no se controla que siga
 * activo: se tiene que poder mover un turno viejo.
 */
async function buildItems(tx: Tx, startAt: Date, items: AppointmentItemInput[], current: AppointmentItem[]) {
    const ids = items.flatMap((item) => item.id ?? []);
    if (new Set(ids).size !== ids.length || ids.some((id) => !current.some((item) => item.id === id))) {
        throw new z.ZodError([{ code: 'custom', path: ['items'], message: 'Hay servicios que no son de este turno', input: ids }]);
    }

    const planned = items.map((item) => ({ ...item, before: current.find((other) => other.id === item.id) }));
    const newServices = planned.filter((item) => item.serviceId !== item.before?.serviceId).map((item) => item.serviceId);
    const services = await findActiveServices(tx, newServices);
    if (new Set(newServices).size !== services.length) throw new ConflictError('service_unavailable');

    const newProfessionals = new Set(
        planned.filter((item) => item.professionalId !== item.before?.professionalId).map((item) => item.professionalId),
    );
    if ((await countActiveProfessionals(tx, [...newProfessionals])) !== newProfessionals.size) {
        throw new ConflictError('professional_unavailable');
    }

    const timed = planned.map(({ before, durationMinutes, price, ...item }) => {
        const kept = before?.serviceId === item.serviceId ? before : undefined;
        const defaults = kept
            ? { durationMinutes: (kept.endAt.getTime() - kept.startAt.getTime()) / 60_000, price: kept.price }
            : services.find((service) => service.id === item.serviceId)!;
        return {
            id: item.id ?? randomUUID(),
            serviceId: item.serviceId,
            professionalId: item.professionalId,
            durationMinutes: durationMinutes ?? defaults.durationMinutes,
            price: price === undefined ? defaults.price : price,
        };
    });
    return chainItems(startAt, timed).map(({ durationMinutes, ...item }): AppointmentItem => item);
}
