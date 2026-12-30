import { randomUUID } from 'node:crypto';

import {
    type Client as ClientData,
    clientSchema,
    type ClientValues,
    type CustomValues,
    type CustomValuesChange,
    customValuesSchema,
} from '@kala_app/shared';

import type { CustomField } from '../customFields/CustomField.js';

export class Client implements ClientData {
    readonly name: string;
    readonly phone: string | null;
    readonly email: string | null;
    readonly birthDay: number | null;
    readonly birthMonth: number | null;
    readonly notes: string | null;
    readonly acceptsReminders: boolean;
    readonly isArchived: boolean;

    /** No valida: es para lo que ya está guardado. Lo nuevo entra por `create` y `edit`. */
    constructor(
        readonly id: string,
        values: ClientValues,
        readonly customValues: CustomValues,
    ) {
        this.name = values.name;
        this.phone = values.phone;
        this.email = values.email;
        this.birthDay = values.birthDay;
        this.birthMonth = values.birthMonth;
        this.notes = values.notes;
        this.acceptsReminders = values.acceptsReminders;
        this.isArchived = values.isArchived;
    }

    static create(values: ClientValues, customValues: CustomValuesChange, fields: CustomField[]) {
        return new Client(randomUUID(), clientSchema.parse(values), mergeValues({}, customValues, fields));
    }

    edit(changes: Partial<ClientValues>, customValues: CustomValuesChange, fields: CustomField[]) {
        return new Client(
            this.id,
            clientSchema.parse({ ...this, ...changes }),
            mergeValues(this.customValues, customValues, fields),
        );
    }
}

/** Solo toca los campos que llegan: los demás quedan, también los de campos desactivados. */
function mergeValues(current: CustomValues, changes: CustomValuesChange, fields: CustomField[]): CustomValues {
    const merged = { ...current };
    for (const [id, value] of Object.entries(customValuesSchema(fields).parse(changes))) {
        if (value === null) delete merged[id];
        else if (value !== undefined) merged[id] = value;
    }
    return merged;
}
