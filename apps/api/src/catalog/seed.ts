import type { catalogItemSchema } from '@kala_app/shared';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { z } from 'zod';

import { catalogItems } from '../db/schema/access.js';

const proFeatures = ['online_booking', 'deposits', 'whatsapp_reminders', 'commissions', 'reports'] as const;

// Punto de partida: los precios y qué se vende suelto se definen aparte.
const ITEMS: Omit<z.output<typeof catalogItemSchema>, 'forSale'>[] = [
    { key: 'esencial', type: 'plan', name: 'Esencial', features: [], limits: { professionals: 2 } },
    { key: 'pro', type: 'plan', name: 'Pro', features: [...proFeatures], limits: { professionals: 5, reminders: 100 } },
    {
        key: 'ia',
        type: 'plan',
        name: 'IA',
        features: [...proFeatures, 'ai_chat', 'mcp'],
        limits: { professionals: 5, reminders: 100, ai_messages: 300 },
    },
    { key: 'mcp', type: 'addon', name: 'Conector MCP', features: ['mcp'], limits: {} },
    {
        key: 'reminders_100',
        type: 'addon',
        name: '100 recordatorios',
        features: ['whatsapp_reminders'],
        limits: { reminders: 100 },
    },
    { key: 'extra_professional', type: 'addon', name: 'Profesional extra', features: [], limits: { professionals: 1 } },
];

export async function seedCatalog(db: NodePgDatabase) {
    const created = await db.insert(catalogItems).values(ITEMS).onConflictDoNothing().returning({ key: catalogItems.key });
    return created.map((i) => i.key);
}
