import { type ClientsQuery, normalizePhone, type Paginated } from '@kala_app/shared';
import { and, asc, desc, eq, or, type SQL, sql } from 'drizzle-orm';

import { plain } from '../db/plain.js';
import { appointments } from '../db/schema/appointments.js';
import { clients } from '../db/schema/clients.js';
import type { Tx } from '../db/withBusiness.js';
import { Client } from './Client.js';

// Reciben la transacción de withBusiness: RLS filtra por negocio.

const ORDER: Record<ClientsQuery['sort'], SQL> = {
    name: asc(plain(clients.name)),
    '-name': desc(plain(clients.name)),
    recent: desc(clients.createdAt),
};

/** Los dígitos a buscar en el teléfono, entero o una parte. Vacío si lo escrito no es un número. */
function phoneDigits(search: string) {
    if (/[^\d\s()+.-]/.test(search)) return '';
    return (normalizePhone(search) ?? search).replace(/\D/g, '').replace(/^0/, '');
}

const toClient = (row: typeof clients.$inferSelect) => new Client(row.id, row, row.customValues);

export async function listClients(
    tx: Tx,
    { page, pageSize, search, status, sort }: ClientsQuery,
): Promise<Paginated<Client>> {
    const digits = phoneDigits(search);
    const matches = and(
        search
            ? or(
                sql`strpos(${plain(clients.name)}, ${plain(search)}) > 0`,
                digits ? sql`strpos(${clients.phone}, ${digits}) > 0` : undefined,
            )
            : undefined,
        status === 'all' ? undefined : eq(clients.isArchived, status === 'archived'),
    );
    const rows = await tx
        .select()
        .from(clients)
        .where(matches)
        // El id desempata, para que nadie se repita ni falte entre páginas.
        .orderBy(ORDER[sort], asc(clients.id))
        .limit(pageSize)
        .offset((page - 1) * pageSize);
    return { items: rows.map(toClient), total: await tx.$count(clients, matches) };
}

export async function findClient(tx: Tx, id: string) {
    const [row] = await tx.select().from(clients).where(eq(clients.id, id));
    return row ? toClient(row) : null;
}

/** Bloquea la fila, para que dos ediciones a la vez no se pisen los campos propios. */
export async function findClientForUpdate(tx: Tx, id: string) {
    const [row] = await tx.select().from(clients).where(eq(clients.id, id)).for('update');
    return row ? toClient(row) : null;
}

export async function saveClient(tx: Tx, businessId: string, client: Client) {
    const { id, ...values } = client;
    await tx
        .insert(clients)
        .values({ businessId, id, ...values })
        .onConflictDoUpdate({ target: [clients.businessId, clients.id], set: values });
}

/** Si tuvo algún turno, aunque se haya cancelado. */
export async function hasHistory(tx: Tx, clientId: string) {
    return (await tx.$count(appointments, eq(appointments.clientId, clientId))) > 0;
}

/** false si el negocio no tiene ese cliente. */
export async function deleteClient(tx: Tx, id: string) {
    return (await tx.delete(clients).where(eq(clients.id, id)).returning({ id: clients.id })).length > 0;
}
