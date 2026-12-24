import { servicesQuerySchema, type ServiceValues } from '@kala_app/shared';
import { z } from 'zod';

import { assertOwner, assertWritable } from '../access/assert.js';
import type { Ctx } from '../business/context.js';
import { withBusiness } from '../db/withBusiness.js';
import { Service } from './Service.js';
import { findService, listCategories, listServices, saveService } from './serviceRepository.js';

export function getServices(ctx: Ctx, query: z.input<typeof servicesQuerySchema>) {
    const filters = servicesQuerySchema.parse(query);
    return withBusiness(ctx.businessId, (tx) => listServices(tx, filters));
}

export function getCategories(ctx: Ctx) {
    return withBusiness(ctx.businessId, listCategories);
}

/** null si el negocio no tiene ese servicio. */
export async function getService(ctx: Ctx, id: string) {
    const serviceId = z.uuid().parse(id);
    return withBusiness(ctx.businessId, (tx) => findService(tx, serviceId));
}

export async function createService(ctx: Ctx, values: ServiceValues) {
    assertOwner(ctx);
    assertWritable(ctx);
    const service = Service.create(values);
    await withBusiness(ctx.businessId, (tx) => saveService(tx, ctx.businessId, service));
    return service;
}

/** null si el negocio no tiene ese servicio. */
export async function updateService(ctx: Ctx, id: string, changes: Partial<ServiceValues>) {
    assertOwner(ctx);
    assertWritable(ctx);
    const serviceId = z.uuid().parse(id);
    return withBusiness(ctx.businessId, async (tx) => {
        const edited = (await findService(tx, serviceId))?.edit(changes);
        if (!edited) return null;
        await saveService(tx, ctx.businessId, edited);
        return edited;
    });
}
