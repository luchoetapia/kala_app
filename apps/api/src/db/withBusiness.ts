import { sql } from 'drizzle-orm';

import { db } from './client.js';

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Única vía para datos de un negocio: RLS oculta todo lo que no sea suyo.
export function withBusiness<T>(businessId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
    return db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.business_id', ${businessId}, true)`);
        return fn(tx);
    });
}
