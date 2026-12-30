import { randomUUID } from 'node:crypto';

import { customFieldSchema, type CustomFieldValues, type FieldOption, type FieldType } from '@kala_app/shared';

/** Un dato que el negocio suma a la ficha de sus clientes. */
export class CustomField implements CustomFieldValues {
    readonly label: string;
    readonly type: FieldType;
    readonly options: FieldOption[];
    readonly unit: string | null;
    readonly isSensitive: boolean;
    readonly isActive: boolean;

    /** No valida: es para lo que ya está guardado. Lo nuevo entra por `create` y `edit`. */
    constructor(
        readonly id: string,
        values: CustomFieldValues,
    ) {
        this.label = values.label;
        this.type = values.type;
        this.options = values.options;
        this.unit = values.unit;
        this.isSensitive = values.isSensitive;
        this.isActive = values.isActive;
    }

    static create(values: CustomFieldValues) {
        return new CustomField(randomUUID(), customFieldSchema.parse(values));
    }

    edit(changes: Partial<CustomFieldValues>) {
        return new CustomField(this.id, customFieldSchema.parse({ ...this, ...changes }));
    }
}
