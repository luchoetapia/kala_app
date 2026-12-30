import { clientsQuerySchema, type CreateClient, type UpdateClient } from '@kala_app/shared';
import { z } from 'zod';

import { assertActive, assertOwner, assertWritable } from '../access/assert.js';
import type { Ctx } from '../business/context.js';
import { ConflictError } from '../ConflictError.js';
import { lockFieldsForValues } from '../customFields/customFieldRepository.js';
import { withBusiness } from '../db/withBusiness.js';
import { Client } from './Client.js';
import { deleteClient, findClient, findClientForUpdate, hasHistory, listClients, saveClient } from './clientRepository.js';

// Todo el equipo ve y edita a todos: a veces hay que darle turno al cliente de quien falta o ya no trabaja.

export async function getClients(ctx: Ctx, query: z.input<typeof clientsQuerySchema>) {
    assertActive(ctx);
    const filters = clientsQuerySchema.parse(query);
    return withBusiness(ctx.businessId, (tx) => listClients(tx, filters));
}

/** null si el negocio no tiene ese cliente. */
export async function getClient(ctx: Ctx, id: string) {
    assertActive(ctx);
    const clientId = z.uuid().parse(id);
    return withBusiness(ctx.businessId, (tx) => findClient(tx, clientId));
}

export async function createClient(ctx: Ctx, { customValues = {}, ...values }: CreateClient) {
    assertWritable(ctx);
    return withBusiness(ctx.businessId, async (tx) => {
        const client = Client.create({ ...values, isArchived: false }, customValues, await lockFieldsForValues(tx));
        await saveClient(tx, ctx.businessId, client);
        return client;
    });
}

/** null si el negocio no tiene ese cliente. */
export async function updateClient(ctx: Ctx, id: string, { customValues = {}, ...changes }: UpdateClient) {
    assertWritable(ctx);
    const clientId = z.uuid().parse(id);
    return withBusiness(ctx.businessId, async (tx) => {
        const fields = await lockFieldsForValues(tx);
        const current = await findClientForUpdate(tx, clientId);
        if (!current) return null;
        const edited = current.edit(changes, customValues, fields);
        if (edited.isArchived !== current.isArchived) assertOwner(ctx);
        await saveClient(tx, ctx.businessId, edited);
        return edited;
    });
}

/** Quien tiene historial no se borra: se archiva. false si el negocio no tiene ese cliente. */
export async function removeClient(ctx: Ctx, id: string) {
    assertOwner(ctx);
    assertWritable(ctx);
    const clientId = z.uuid().parse(id);
    return withBusiness(ctx.businessId, async (tx) => {
        // Con la fila bloqueada, nadie le agenda un turno mientras se borra.
        if (!(await findClientForUpdate(tx, clientId))) return false;
        if (await hasHistory(tx, clientId)) throw new ConflictError('client_has_history');
        return deleteClient(tx, clientId);
    });
}
