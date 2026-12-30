import { type CustomFieldValues, fieldOrderSchema } from '@kala_app/shared';
import { z } from 'zod';

import { assertActive, assertOwner, assertWritable } from '../access/assert.js';
import type { Ctx } from '../business/context.js';
import { ConflictError } from '../ConflictError.js';
import { withBusiness } from '../db/withBusiness.js';
import { CustomField } from './CustomField.js';
import {
    deleteField,
    findFieldForUpdate,
    findUsage,
    insertField,
    listFields,
    orderFields,
    updateField,
} from './customFieldRepository.js';

/** Todos, también los desactivados, en el orden de la ficha. */
export async function getCustomFields(ctx: Ctx) {
    assertActive(ctx);
    return withBusiness(ctx.businessId, listFields);
}

/** Lo que ya no se puede cambiar del campo. null si el negocio no lo tiene. */
export async function getCustomFieldUsage(ctx: Ctx, id: string) {
    assertOwner(ctx);
    const fieldId = z.uuid().parse(id);
    return withBusiness(ctx.businessId, async (tx) => {
        const field = await findFieldForUpdate(tx, fieldId);
        return field && findUsage(tx, field);
    });
}

export async function createCustomField(ctx: Ctx, values: CustomFieldValues) {
    assertOwner(ctx);
    assertWritable(ctx);
    const field = CustomField.create(values);
    await withBusiness(ctx.businessId, (tx) => insertField(tx, ctx.businessId, field));
    return field;
}

/** null si el negocio no tiene ese campo. */
export async function updateCustomField(ctx: Ctx, id: string, changes: Partial<CustomFieldValues>) {
    assertOwner(ctx);
    assertWritable(ctx);
    const fieldId = z.uuid().parse(id);
    return withBusiness(ctx.businessId, async (tx) => {
        const current = await findFieldForUpdate(tx, fieldId);
        if (!current) return null;
        const edited = current.edit(changes);
        const { isUsed, usedOptionIds } = await findUsage(tx, current);
        const kept = edited.options.map((option) => option.id);
        // Lo que ya cargaron los clientes tiene que seguir siendo válido.
        if (isUsed && (edited.type !== current.type || usedOptionIds.some((optionId) => !kept.includes(optionId)))) {
            throw new ConflictError('field_in_use');
        }
        await updateField(tx, edited);
        return edited;
    });
}

export async function orderCustomFields(ctx: Ctx, input: z.input<typeof fieldOrderSchema>) {
    assertOwner(ctx);
    assertWritable(ctx);
    const { ids } = fieldOrderSchema.parse(input);
    await withBusiness(ctx.businessId, (tx) => orderFields(tx, ids));
}

/** false si el negocio no tiene ese campo. */
export async function removeCustomField(ctx: Ctx, id: string) {
    assertOwner(ctx);
    assertWritable(ctx);
    const fieldId = z.uuid().parse(id);
    return withBusiness(ctx.businessId, async (tx) => {
        const field = await findFieldForUpdate(tx, fieldId);
        if (!field) return false;
        if ((await findUsage(tx, field)).isUsed) throw new ConflictError('field_in_use');
        await deleteField(tx, fieldId);
        return true;
    });
}
