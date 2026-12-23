import type { Access, Feature, Limit } from '@kala_app/shared';

type WithAccess = { access: Access };

export class AccessError extends Error {
    constructor(
        readonly code: 'feature_not_available' | 'limit_reached' | 'read_only',
        readonly details: { feature?: Feature; limit?: Limit; max?: number } = {},
    ) {
        super(code);
    }
}

// Se llaman desde los servicios: el chat de IA y el MCP no pasan por las rutas.
export function assertFeature({ access }: WithAccess, feature: Feature) {
    if (!access.features.includes(feature)) throw new AccessError('feature_not_available', { feature });
}

export function assertWritable({ access }: WithAccess) {
    if (access.readOnly) throw new AccessError('read_only');
}

/** `currentUsage` es lo ya usado, sin contar lo que se quiere agregar. */
export function assertWithinLimit({ access }: WithAccess, limit: Limit, currentUsage: number) {
    const max = access.limits[limit];
    if (currentUsage >= max) throw new AccessError('limit_reached', { limit, max });
}
