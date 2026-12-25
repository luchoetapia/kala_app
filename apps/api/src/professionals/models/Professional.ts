import { randomUUID } from 'node:crypto';

import { professionalSchema, type ProfessionalValues } from '@kala_app/shared';

/** Van aparte de los valores: los define la API, nunca quien edita. */
type ProfessionalLinks = { userId: string | null; invitationId: string | null; photoPath: string | null };

/** Quien atiende en el negocio, tenga o no usuario. No se borra: se desactiva, porque los turnos la siguen usando. */
export class Professional implements ProfessionalValues, ProfessionalLinks {
    readonly userId: string | null;
    readonly invitationId: string | null;
    readonly photoPath: string | null;
    readonly name: string;
    readonly phone: string | null;
    readonly commissionPct: number | null;
    readonly isActive: boolean;

    /** No valida: es para lo que ya está guardado. Lo nuevo entra por `create` y `edit`. */
    constructor(
        readonly id: string,
        links: ProfessionalLinks,
        values: ProfessionalValues,
    ) {
        this.userId = links.userId;
        this.invitationId = links.invitationId;
        this.photoPath = links.photoPath;
        this.name = values.name;
        this.phone = values.phone;
        this.commissionPct = values.commissionPct;
        this.isActive = values.isActive;
    }

    static create(values: ProfessionalValues) {
        const links = { userId: null, invitationId: null, photoPath: null };
        return new Professional(randomUUID(), links, professionalSchema.parse(values));
    }

    edit(changes: Partial<ProfessionalValues>) {
        return new Professional(this.id, this, professionalSchema.parse({ ...this, ...changes }));
    }

    /** null la quita. */
    withPhoto(photoPath: string | null) {
        return new Professional(this.id, { ...this, photoPath }, this);
    }

    withUser(userId: string) {
        return new Professional(this.id, { ...this, userId, invitationId: null }, this);
    }

    withInvitation(invitationId: string) {
        return new Professional(this.id, { ...this, userId: null, invitationId }, this);
    }
}
