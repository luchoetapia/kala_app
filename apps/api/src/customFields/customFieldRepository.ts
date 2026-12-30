import { and, asc, eq, inArray, sql } from 'drizzle-orm';

import { clients, customFields } from '../db/schema/clients.js';
import type { Tx } from '../db/withBusiness.js';
import { CustomField } from './CustomField.js';

// Reciben la transacción de withBusiness: RLS filtra por negocio.
// Los de trabajos se suman con los turnos: por ahora son todos de clientes.
const ofClients = eq(customFields.appliesTo, 'client');

export async function listFields(tx: Tx) {
    const rows = await tx.select().from(customFields).where(ofClients).orderBy(asc(customFields.position), asc(customFields.id));
    return rows.map((row) => new CustomField(row.id, row));
}

/** Los bloquea hasta guardar el cliente, para que nadie cambie un campo mientras se validan sus valores. */
export async function lockFieldsForValues(tx: Tx) {
    const rows = await tx.select().from(customFields).where(ofClients).for('share');
    return rows.map((row) => new CustomField(row.id, row));
}

/** Bloquea la fila: espera a quien esté guardando valores y frena a los que siguen. */
export async function findFieldForUpdate(tx: Tx, id: string) {
    const [row] = await tx.select().from(customFields).where(and(ofClients, eq(customFields.id, id))).for('update');
    return row ? new CustomField(row.id, row) : null;
}

export async function insertField(tx: Tx, businessId: string, field: CustomField) {
    const position = sql`(select coalesce(max(position), 0) + 1 from custom_fields)`;
    await tx.insert(customFields).values({ businessId, ...field, appliesTo: 'client', position });
}

export async function updateField(tx: Tx, { id, ...values }: CustomField) {
    await tx.update(customFields).set(values).where(eq(customFields.id, id));
}

export async function deleteField(tx: Tx, id: string) {
    await tx.delete(customFields).where(eq(customFields.id, id));
}

/** Quien no figura en `ids` queda donde estaba. */
export async function orderFields(tx: Tx, ids: string[]) {
    if (!ids.length) return;
    await tx
        .update(customFields)
        .set({ position: sql`array_position(${sql.param(ids)}::uuid[], ${customFields.id})` })
        .where(and(ofClients, inArray(customFields.id, ids)));
}

/** Si algún cliente tiene ese dato, y qué opciones están elegidas. */
export async function findUsage(tx: Tx, { id, options }: CustomField) {
    const value = sql`${clients.customValues} -> ${id}`;
    const isUsed = (await tx.$count(clients, sql`jsonb_exists(${clients.customValues}, ${id})`)) > 0;
    if (!isUsed || !options.length) return { isUsed, usedOptionIds: [] };

    // Una opción se guarda suelta y varias en una lista: `@>` encuentra las dos.
    const [used] = await tx
        .select(
            Object.fromEntries(
                options.map((option) => [option.id, sql<boolean>`bool_or(${value} @> ${JSON.stringify(option.id)}::jsonb)`]),
            ),
        )
        .from(clients);
    return { isUsed, usedOptionIds: options.map((option) => option.id).filter((optionId) => used![optionId]) };
}
