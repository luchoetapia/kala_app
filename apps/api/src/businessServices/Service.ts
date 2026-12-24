import { randomUUID } from 'node:crypto';

import { serviceSchema, type ServiceValues } from '@kala_app/shared';

/** Un servicio que ofrece el negocio. No se borra: se desactiva, porque los turnos lo siguen usando. */
export class Service implements ServiceValues {
    readonly name: string;
    readonly description: string | null;
    readonly category: string | null;
    readonly durationMinutes: number;
    readonly price: number | null;
    readonly isActive: boolean;
    readonly isBookableOnline: boolean;

    /** No valida: es para lo que ya está guardado. Lo nuevo entra por `create` y `edit`. */
    constructor(
        readonly id: string,
        values: ServiceValues,
    ) {
        this.name = values.name;
        this.description = values.description;
        this.category = values.category;
        this.durationMinutes = values.durationMinutes;
        this.price = values.price;
        this.isActive = values.isActive;
        this.isBookableOnline = values.isBookableOnline;
    }

    static create(values: ServiceValues) {
        return new Service(randomUUID(), serviceSchema.parse(values));
    }

    edit(changes: Partial<ServiceValues>) {
        return new Service(this.id, serviceSchema.parse({ ...this, ...changes }));
    }
}
