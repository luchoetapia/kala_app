import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

import { db, pool } from '../src/db/client.js';
import { businessAddons, catalogItems, subscriptions } from '../src/db/schema/access.js';
import { businesses } from '../src/db/schema/auth.js';
import { withBusiness } from '../src/db/with-business.js';

const adminPool = new Pool({ connectionString: inject('testAdminUrl') });
const admin = drizzle(adminPool);

// drizzle envuelve el error de Postgres y deja el original en `cause`.
const pgError = (code: string) => expect.objectContaining({ cause: expect.objectContaining({ code }) });
const FORBIDDEN = pgError('42501');

beforeAll(async () => {
    // Un pool chico obliga a reutilizar conexiones entre negocios.
    pool.options.max = 2;

    await admin.insert(businesses).values(
        ['a', 'b', 'c'].map((id) => ({ id, name: id, slug: `rls-${id}`, createdAt: new Date() })),
    );
    await admin.insert(catalogItems).values([
        { key: 'rls-plan', type: 'plan', name: 'Plan', features: [], limits: {} },
        { key: 'rls-addon', type: 'addon', name: 'Addon', features: ['mcp'], limits: {} },
    ]);
    await admin.insert(subscriptions).values([
        { businessId: 'a', planKey: 'rls-plan' },
        { businessId: 'b', planKey: 'rls-plan' },
    ]);
    await admin.insert(businessAddons).values([
        { businessId: 'a', addonKey: 'rls-addon' },
        { businessId: 'b', addonKey: 'rls-addon' },
    ]);
});

afterAll(async () => {
    await admin.delete(businesses);
    await admin.delete(catalogItems);
    await adminPool.end();
    await pool.end();
});

describe('aislamiento entre negocios', () => {
    it('la API usa un rol sujeto a RLS', async () => {
        const { rows } = await db.execute(
            sql`select rolname, rolsuper, rolbypassrls from pg_roles where rolname = current_user`,
        );
        expect(rows).toEqual([{ rolname: 'kala_app', rolsuper: false, rolbypassrls: false }]);
    });

    it('una consulta sin filtro solo devuelve filas del negocio', async () => {
        const [subs, addons] = await withBusiness('a', async (tx) => [
            await tx.select().from(subscriptions),
            await tx.select().from(businessAddons),
        ]);
        expect(subs.map((s) => s.businessId)).toEqual(['a']);
        expect(addons.map((a) => a.businessId)).toEqual(['a']);
    });

    it('fuera de withBusiness no devuelve nada, aunque la conexión se haya usado antes', async () => {
        await withBusiness('a', (tx) => tx.select().from(subscriptions));
        for (let i = 0; i < 4; i++) {
            expect(await db.select().from(subscriptions)).toEqual([]);
            expect(await db.select().from(businessAddons)).toEqual([]);
        }
    });

    it('no deja insertar datos de otro negocio', async () => {
        await expect(
            withBusiness('a', (tx) => tx.insert(subscriptions).values({ businessId: 'c', planKey: 'rls-plan' })),
        ).rejects.toEqual(FORBIDDEN);
    });

    it('deja crear la suscripción propia', async () => {
        await withBusiness('c', (tx) => tx.insert(subscriptions).values({ businessId: 'c', planKey: 'rls-plan' }));
        expect(await withBusiness('c', (tx) => tx.select().from(subscriptions))).toHaveLength(1);
    });

    it('no se mezclan negocios en paralelo', async () => {
        const ids = Array.from({ length: 20 }, (_, i) => (i % 2 ? 'a' : 'b'));
        const results = await Promise.all(
            ids.map((id) =>
                withBusiness(id, async (tx) => {
                    await tx.execute(sql`select pg_sleep(0.01)`);
                    return tx.select().from(subscriptions);
                }),
            ),
        );
        expect(results.map((rows) => rows.map((r) => r.businessId))).toEqual(ids.map((id) => [id]));
    });

    it('la API no puede cambiar el catálogo, los planes ni los extras contratados', async () => {
        await expect(db.update(catalogItems).set({ name: 'x' })).rejects.toEqual(FORBIDDEN);
        await expect(
            withBusiness('a', (tx) =>
                tx.update(subscriptions).set({ fullAccessUntil: null }).where(eq(subscriptions.businessId, 'a')),
            ),
        ).rejects.toEqual(FORBIDDEN);
        await expect(
            withBusiness('a', (tx) => tx.insert(businessAddons).values({ businessId: 'a', addonKey: 'rls-addon' })),
        ).rejects.toEqual(FORBIDDEN);
    });
});
