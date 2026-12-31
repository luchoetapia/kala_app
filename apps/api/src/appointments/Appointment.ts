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
    /** Sus notas y fotos; null hasta completar el turno. */
    workId: string | null;
    /** null hasta completar el turno, o si no cobra comisión. */
    commissionPct: number | null;
    commissionAmount: number | null;
};

const commissionOf = (price: number | null, pct: number | null) =>
    price === null || pct === null ? null : Math.round(price * pct) / 100;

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

    /** Al reabrir un turno completado se conservan sus trabajos; la comisión se vuelve a calcular al completarlo. */
    changeStatus(status: AppointmentStatus) {
        // Uno de antes nunca estuvo en la agenda: no se puede reabrir.
        if (this.source === 'past' || !canChangeStatus(this.status, status)) throw new ConflictError('invalid_status_change');
        const items =
            this.status === 'completed'
                ? this.items.map((item) => ({ ...item, commissionPct: null, commissionAmount: null }))
                : this.items;
        return new Appointment(this.id, { ...this, status, items });
    }

    /** Saca de la cartera uno de los de antes. Los de la agenda no se borran. Sin más trabajos, queda cancelado. */
    removeWork(workId: string) {
        if (this.source !== 'past') throw new ConflictError('invalid_status_change');
        const others = this.items.filter((item) => item.workId !== workId);
        return others.length
            ? new Appointment(this.id, { ...this, items: others })
            : new Appointment(this.id, { ...this, status: 'cancelled', items: this.items.map((item) => ({ ...item, workId: null })) });
    }

    /** Si ya estaba completado, corrige los precios y trabajos con el porcentaje de comisión de aquel momento. */
    complete(results: { id: string; price: number | null; workId: string }[], currentPct: Map<string, number | null>) {
        const isDone = this.status === 'completed';
        if (!isDone && !canChangeStatus(this.status, 'completed')) throw new ConflictError('invalid_status_change');
        const items = this.items.map((item) => {
            const { price, workId } = results.find(({ id }) => id === item.id)!;
            const commissionPct = isDone ? item.commissionPct : (currentPct.get(item.professionalId) ?? null);
            return { ...item, price, workId, commissionPct, commissionAmount: commissionOf(price, commissionPct) };
        });
        return new Appointment(this.id, { ...this, status: 'completed', items });
    }
}
