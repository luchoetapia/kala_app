import { spawnSync } from 'node:child_process';

import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, afterEach, beforeEach, describe, expect, inject, it } from 'vitest';

import { addPrice, countBusinessesUsing, getCurrentPrice, getItem, saveItem } from '../src/catalog/catalogService.js';
import { seedCatalog } from '../src/catalog/seed.js';
import { businessAddons, catalogItems, catalogPrices, subscriptions } from '../src/db/schema/access.js';
import { businesses } from '../src/db/schema/auth.js';

const pool = new Pool({ connectionString: inject('testAdminUrl') });
const db = drizzle(pool);

const now = new Date('2026-12-23T12:00:00Z');
const day = (n: number) => new Date(now.getTime() + n * 86_400_000);

beforeEach(() => seedCatalog(db));
afterEach(async () => {
    await db.delete(businesses);
    await db.delete(catalogPrices);
    await db.delete(catalogItems);
});
afterAll(() => pool.end());

describe('carga inicial', () => {
    it('crea los seis ítems sin precio', async () => {
        const items = await db.select().from(catalogItems);
        expect(items.map((i) => i.key).sort()).toEqual([
            'esencial', 'extra_professional', 'ia', 'mcp', 'pro', 'reminders_100',
        ]);
        expect(await db.select().from(catalogPrices)).toEqual([]);
    });

    it('repetirla no pisa cambios hechos después', async () => {
        await db.update(catalogItems).set({ name: 'Pro nuevo' }).where(eq(catalogItems.key, 'pro'));
        await seedCatalog(db);
        expect((await getItem(db, 'pro'))?.name).toBe('Pro nuevo');
        expect(await db.select().from(catalogItems)).toHaveLength(6);
    });
});

describe('saveItem', () => {
    const item = { key: 'reportes', type: 'addon', name: 'Reportes', features: ['reports'], limits: {}, forSale: true } as const;

    it('crea y después edita', async () => {
        await saveItem(db, { ...item, features: [...item.features] });
        await saveItem(db, { ...item, features: ['reports', 'commissions'], forSale: false });
        expect(await getItem(db, 'reportes')).toMatchObject({ features: ['reports', 'commissions'], forSale: false });
    });

    it('rechaza una herramienta que el código no conoce', async () => {
        await expect(saveItem(db, { ...item, features: ['teletransporte'] } as never)).rejects.toThrow();
        expect(await getItem(db, 'reportes')).toBeUndefined();
    });

    it('no deja convertir un plan en extra', async () => {
        await expect(saveItem(db, { ...item, features: [], key: 'pro' })).rejects.toThrow('plan');
        expect((await getItem(db, 'pro'))?.type).toBe('plan');
    });
});

describe('precios', () => {
    it('sin precio cargado devuelve null', async () => {
        expect(await getCurrentPrice(db, 'pro', now)).toBeNull();
    });

    it('rige el más reciente que ya empezó', async () => {
        await addPrice(db, { itemKey: 'pro', amount: 100, validFrom: day(-10) }, now);
        await addPrice(db, { itemKey: 'pro', amount: 300, validFrom: day(10) }, now);
        await addPrice(db, { itemKey: 'pro', amount: 200.5, validFrom: day(-1) }, now);
        await addPrice(db, { itemKey: 'ia', amount: 999, validFrom: day(-1) }, now);
        expect(await getCurrentPrice(db, 'pro', now)).toBe(200.5);
        expect(await getCurrentPrice(db, 'pro', day(10))).toBe(300);
    });

    it('uno programado se puede corregir; uno que ya rige, no', async () => {
        await addPrice(db, { itemKey: 'pro', amount: 300, validFrom: day(10) }, now);
        await addPrice(db, { itemKey: 'pro', amount: 350, validFrom: day(10) }, now);
        expect(await getCurrentPrice(db, 'pro', day(10))).toBe(350);
        await expect(addPrice(db, { itemKey: 'pro', amount: 1, validFrom: day(10) }, day(10))).rejects.toThrow('ya rige');
        expect(await getCurrentPrice(db, 'pro', day(10))).toBe(350);
    });

    it('rechaza montos inválidos e ítems inexistentes', async () => {
        await expect(addPrice(db, { itemKey: 'pro', amount: -1, validFrom: now }, now)).rejects.toThrow();
        await expect(addPrice(db, { itemKey: 'pro', amount: 1.555, validFrom: now }, now)).rejects.toThrow();
        await expect(addPrice(db, { itemKey: 'nada', amount: 1, validFrom: now }, now)).rejects.toThrow('nada');
    });
});

it('countBusinessesUsing cuenta negocios, no contrataciones, y saltea las terminadas', async () => {
    await db.insert(businesses).values(['a', 'b', 'c'].map((id) => ({ id, name: id, slug: `cat-${id}`, createdAt: now })));
    await db.insert(subscriptions).values([{ businessId: 'a', planKey: 'pro' }, { businessId: 'b', planKey: 'pro' }]);
    await db.insert(businessAddons).values([
        { businessId: 'a', addonKey: 'mcp' },
        { businessId: 'a', addonKey: 'mcp', endsAt: day(5) },
        { businessId: 'b', addonKey: 'mcp', startsAt: day(-9), endsAt: day(-1) },
    ]);
    expect(await countBusinessesUsing(db, 'pro', now)).toBe(2);
    expect(await countBusinessesUsing(db, 'mcp', now)).toBe(1);
    expect(await countBusinessesUsing(db, 'ia', now)).toBe(0);
});

describe('comandos', () => {
    const cli = (args: string[], input = '') =>
        spawnSync('npx', ['tsx', 'src/cli.ts', ...args], { input, encoding: 'utf8', env: process.env });

    it('editar un dato conserva los demás', async () => {
        expect(cli(['catalog:item', '--key', 'pro', '--name', 'Pro Plus']).status).toBe(0);
        expect(await getItem(db, 'pro')).toMatchObject({ name: 'Pro Plus', type: 'plan', limits: { professionals: 5, reminders: 100 } });
    });

    it('pide confirmar si hay negocios afectados', async () => {
        await db.insert(businesses).values({ id: 'a', name: 'a', slug: 'cat-a', createdAt: now });
        await db.insert(subscriptions).values({ businessId: 'a', planKey: 'pro' });
        const args = ['catalog:item', '--key', 'pro', '--features', ''];
        expect(cli(args, 'n\n').stdout).toContain('1 negocio');
        expect((await getItem(db, 'pro'))?.features).toHaveLength(5);
        cli(args, 's\n');
        expect((await getItem(db, 'pro'))?.features).toEqual([]);
    });

    it('no confunde 29.900 con 29,9', async () => {
        expect(cli(['catalog:price', '--key', 'pro', '--amount', '29.900']).status).toBe(1);
        expect(cli(['catalog:price', '--key', 'pro', '--amount', '29900']).status).toBe(0);
        expect(await getCurrentPrice(db, 'pro', new Date())).toBe(29900);
    });
}, 30_000);
