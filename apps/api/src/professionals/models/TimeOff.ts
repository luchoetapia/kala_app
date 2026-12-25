import { randomUUID } from 'node:crypto';

import { timeOffSchema, type TimeOffValues } from '@kala_app/shared';

/** Vacaciones, un día libre o un feriado. Sin profesional, cierra todo el negocio. */
export class TimeOff implements TimeOffValues {
    readonly professionalId: string | null;
    readonly startAt: Date;
    readonly endAt: Date;
    readonly reason: string | null;

    /** No valida: es para lo que ya está guardado. Lo nuevo entra por `create` y `edit`. */
    constructor(
        readonly id: string,
        values: TimeOffValues,
    ) {
        this.professionalId = values.professionalId;
        this.startAt = values.startAt;
        this.endAt = values.endAt;
        this.reason = values.reason;
    }

    static create(values: TimeOffValues) {
        return new TimeOff(randomUUID(), timeOffSchema.parse(values));
    }

    edit(changes: Partial<TimeOffValues>) {
        return new TimeOff(this.id, timeOffSchema.parse({ ...this, ...changes }));
    }
}
