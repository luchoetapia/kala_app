import { z } from 'zod';

// Turnos, clientes, trabajos, stock y caja están en todos los planes, por eso no figuran.
export const FEATURES = [
    'online_booking',
    'deposits',
    'whatsapp_reminders',
    'commissions',
    'reports',
    'ai_chat',
    'mcp',
] as const;
export type Feature = (typeof FEATURES)[number];

export const LIMITS = ['professionals', 'reminders', 'ai_messages'] as const;
export type Limit = (typeof LIMITS)[number];

export const catalogItemSchema = z.object({
    key: z.string().regex(/^[a-z0-9_]+$/),
    type: z.enum(['plan', 'addon']),
    name: z.string().trim().min(1),
    features: z.array(z.enum(FEATURES)),
    limits: z.partialRecord(z.enum(LIMITS), z.int().nonnegative()),
    forSale: z.boolean().default(true),
});

export type Access = {
    features: Feature[];
    limits: Record<Limit, number>;
    readOnly: boolean;
    /** Claves de la base que el código no conoce; quien llama las registra como error. */
    unknownKeys: string[];
};

type ResolveAccessInput = {
    subscription: { planKey: string; fullAccessUntil: Date | null } | undefined;
    addons: { addonKey: string; quantity: number; startsAt: Date; endsAt: Date | null }[];
    catalog: { key: string; features: string[]; limits: Record<string, number> }[];
    now: Date;
};

export function resolveAccess({ subscription, addons, catalog, now }: ResolveAccessInput): Access {
    const features = new Set<string>();
    const limits: Record<Limit, number> = { professionals: 0, reminders: 0, ai_messages: 0 };
    const unknownKeys = new Set<string>();

    // Sin suscripción no se habilita nada: ante la duda, se cierra.
    const contracted = subscription
        ? [
            { key: subscription.planKey, quantity: 1 },
            ...addons
                .filter((a) => a.startsAt <= now && (!a.endsAt || a.endsAt > now))
                .map((a) => ({ key: a.addonKey, quantity: a.quantity })),
        ]
        : [];

    for (const { key, quantity } of contracted) {
        const item = catalog.find((i) => i.key === key);
        if (!item) {
            unknownKeys.add(key);
            continue;
        }
        for (const feature of item.features) {
            if (isOneOf(FEATURES, feature)) features.add(feature);
            else unknownKeys.add(feature);
        }
        for (const [limit, amount] of Object.entries(item.limits)) {
            if (isOneOf(LIMITS, limit)) limits[limit] += amount * quantity;
            else unknownKeys.add(limit);
        }
    }

    return {
        features: FEATURES.filter((f) => features.has(f)),
        limits,
        readOnly: !subscription || (subscription.fullAccessUntil !== null && subscription.fullAccessUntil <= now),
        unknownKeys: [...unknownKeys],
    };
}

function isOneOf<T extends string>(values: readonly T[], value: string): value is T {
    return (values as readonly string[]).includes(value);
}
