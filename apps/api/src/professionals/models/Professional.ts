import { randomUUID } from 'node:crypto';

import { professionalSchema, type ProfessionalValues } from '@kala_app/shared';

/** Quien atiende en el negocio, tenga o no usuario. No se borra: se desactiva, porque los turnos la siguen usando. */
export class Professional implements ProfessionalValues {
    readonly name: string;
    readonly phone: string | null;
    readonly commissionPct: number | null;
    readonly isActive: boolean;

    /** No valida: es para lo que ya está guardado. Lo nuevo entra por `create` y `edit`. */
    constructor(
        readonly id: string,
        readonly userId: string | null,
        /** Va aparte de los valores: la ruta la define la API al subir la foto, nunca quien edita. */
        readonly photoPath: string | null,
        values: ProfessionalValues,
    ) {
        this.name = values.name;
        this.phone = values.phone;
        this.commissionPct = values.commissionPct;
        this.isActive = values.isActive;
    }

    static create(values: ProfessionalValues, userId: string | null = null) {
        return new Professional(randomUUID(), userId, null, professionalSchema.parse(values));
    }

    edit(changes: Partial<ProfessionalValues>) {
        return new Professional(this.id, this.userId, this.photoPath, professionalSchema.parse({ ...this, ...changes }));
    }

    /** null la quita. */
    withPhoto(photoPath: string | null) {
        return new Professional(this.id, this.userId, photoPath, this);
    }
}
