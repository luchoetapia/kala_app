import { randomUUID } from 'node:crypto';

import { type AppointmentSource, type AppointmentStatus, canChangeStatus } from '@kala_app/shared';

import { ConflictError } from '../ConflictError.js';

export type AppointmentItem = {
    id: string;
    serviceId: string;
    professionalId: string;
    startAt: Date;
    endAt: Date;
    price: number | null;
};

type AppointmentValues = {
    clientId: string | null;
    status: AppointmentStatus;
    source: AppointmentSource;
    notes: string | null;
    createdBy: string | null;
    /** En el orden en que se hacen. */
    items: AppointmentItem[];
};

/** Un turno con sus servicios. No se borra: se cancela. */
export class Appointment implements AppointmentValues {
    readonly clientId: string | null;
    readonly status: AppointmentStatus;
    readonly source: AppointmentSource;
    readonly notes: string | null;
    readonly createdBy: string | null;
    readonly items: AppointmentItem[];

    /** No valida: es para lo que ya está guardado. Lo nuevo entra por `create`, `edit` y `changeStatus`. */
    constructor(
        readonly id: string,
        values: AppointmentValues,
    ) {
        this.clientId = values.clientId;
        this.status = values.status;
        this.source = values.source;
        this.notes = values.notes;
        this.createdBy = values.createdBy;
        this.items = values.items;
    }

    static create(values: AppointmentValues) {
        return new Appointment(randomUUID(), values);
    }

    get startAt() {
        return this.items[0]!.startAt;
    }

    get endAt() {
        return this.items.at(-1)!.endAt;
    }

    /** Lo completado, cancelado o ausente primero se vuelve a confirmar. */
    assertEditable() {
        if (this.status !== 'pending' && this.status !== 'confirmed') throw new ConflictError('appointment_closed');
    }

    edit(changes: Partial<Pick<AppointmentValues, 'clientId' | 'notes' | 'items'>>) {
        this.assertEditable();
        return new Appointment(this.id, { ...this, ...changes });
    }

    changeStatus(status: AppointmentStatus) {
        if (!canChangeStatus(this.status, status)) throw new ConflictError('invalid_status_change');
        return new Appointment(this.id, { ...this, status });
    }
}
