import { scheduleSchema, type ScheduleSlot } from '@kala_app/shared';

/** La semana de trabajo de una profesional. Se reemplaza entera: los turnos ya guardan su propio horario. */
export class ProfessionalSchedule {
    /** No valida: es para lo que ya está guardado. Lo nuevo entra por `create`. */
    constructor(
        readonly professionalId: string,
        readonly slots: readonly ScheduleSlot[],
    ) {}

    static create(professionalId: string, slots: ScheduleSlot[]) {
        return new ProfessionalSchedule(professionalId, scheduleSchema.parse(slots));
    }
}
