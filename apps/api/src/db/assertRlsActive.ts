import { sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

// Con el rol postgres o el dueño de las tablas, cada negocio vería los datos de todos.
export async function assertRlsActive(db: NodePgDatabase) {
    const { rows } = await db.execute<{ active: boolean }>(sql`select row_security_active('subscriptions') as active`);
    if (!rows[0]?.active) throw new Error('DATABASE_URL tiene que usar el rol kala_app: el actual saltea RLS');
}
