import type { Access, Feature, Limit } from '@kala_app/shared';

import type { Role } from '../business/context.js';

type WithAccess = { access: Access };

export class AccessError extends Error {
    constructor(
        readonly code:
            | 'feature_not_available'
            | 'limit_reached'
            | 'read_only'
            | 'professional_inactive'
            | 'owner_only'
            | 'not_your_appointment',
        readonly details: { feature?: Feature; limit?: Limit; max?: number } = {},
    ) {
        super(code);
    }
}

// Se llaman desde los servicios: el chat de IA y el MCP no pasan por las rutas.
export function assertFeature({ access }: WithAccess, feature: Feature) {
    if (!access.features.includes(feature)) throw new AccessError('feature_not_available', { feature });
}

export function assertOwner({ role }: { role: Role }) {
    if (role !== 'owner') throw new AccessError('owner_only');
}

/** Para consultas que una profesional desactivada ya no puede hacer, como los datos de los clientes. */
export function assertActive({ isDeactivated }: { isDeactivated?: boolean }) {
    if (isDeactivated) throw new AccessError('professional_inactive');
}

export function assertWritable({ access, isDeactivated }: WithAccess & { isDeactivated?: boolean }) {
    assertActive({ isDeactivated });
    if (access.readOnly) throw new AccessError('read_only');
}

/** `currentUsage` es lo ya usado, sin contar lo que se quiere agregar. */
export function assertWithinLimit({ access }: WithAccess, limit: Limit, currentUsage: number) {
    const max = access.limits[limit];
    if (currentUsage >= max) throw new AccessError('limit_reached', { limit, max });
}
