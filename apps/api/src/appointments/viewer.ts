import type { AppointmentView } from '@kala_app/shared';

import { AccessError } from '../access/assert.js';
import type { Ctx } from '../business/context.js';
import type { Tx } from '../db/withBusiness.js';
import { findAppointmentForUpdate, findOwnProfessionalId } from './appointmentRepository.js';

// Cada profesional ve los turnos donde atiende y modifica solo los que son enteros suyos. Quien administra el negocio, todos.

/** `all` es quien administra el negocio; si no, su ficha, o null si es del equipo y no atiende. */
export async function getViewer(tx: Tx, { role, userId }: Ctx) {
    return role === 'owner' ? 'all' : await findOwnProfessionalId(tx, userId);
}
export type Viewer = Awaited<ReturnType<typeof getViewer>>;

export const attends = (viewer: Viewer, items: { professionalId: string }[]) =>
    viewer === 'all' || items.some((item) => item.professionalId === viewer);

export function assertAllOwn(viewer: Viewer, items: { professionalId: string }[]) {
    if (viewer !== 'all' && items.some((item) => item.professionalId !== viewer)) throw new AccessError('not_your_appointment');
}

/** Saca lo que esa persona no puede ver: precios ajenos y, si está inactiva, el teléfono del cliente. */
export function visibleTo(viewer: Viewer, { isDeactivated }: Ctx, view: AppointmentView): AppointmentView {
    return {
        ...view,
        client: view.client && { ...view.client, phone: isDeactivated ? null : view.client.phone },
        items: view.items.map(({ price, ...item }) =>
            viewer === 'all' || item.professionalId === viewer ? { ...item, price } : item,
        ),
    };
}

/** null si no existe o no atiende ahí. Uno compartido lo ve, pero no lo puede modificar. */
export async function findOwnForUpdate(tx: Tx, viewer: Viewer, id: string) {
    const appointment = await findAppointmentForUpdate(tx, id);
    if (!appointment || !attends(viewer, appointment.items)) return null;
    assertAllOwn(viewer, appointment.items);
    return appointment;
}
