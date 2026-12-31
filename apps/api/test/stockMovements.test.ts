import type { MovementView, ProductView } from '@kala_app/shared';
import { eq, inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, inject, it, vi } from 'vitest';

import type { Ctx } from '../src/business/context.js';
import { pool } from '../src/db/client.js';
import { businesses, users } from '../src/db/schema/auth.js';
import { expenses } from '../src/db/schema/expenses.js';
import { products, stockMovements } from '../src/db/schema/stock.js';
import { productsRouter } from '../src/routes/products.js';
import { requestAs } from './requestAs.js';

const adminPool = new Pool({ connectionString: inject('testAdminUrl') });
const admin = drizzle(adminPool);

const A = 'movements-a';
const B = 'movements-b';
const USER = 'movements-user';

beforeAll(async () => {
    await admin.insert(businesses).values([A, B].map((id) => ({ id, name: id, slug: id, createdAt: new Date() })));
    await admin.insert(users).values({ id: USER, name: 'Bel', email: 'movements@example.com', emailVerified: true });
});
afterEach(async () => {
    vi.useRealTimers();
    await admin.delete(products);
});
afterAll(async () => {
    await admin.delete(businesses).where(inArray(businesses.id, [A, B]));
    await admin.delete(users).where(eq(users.id, USER));
    await adminPool.end();
    await pool.end();
});

const setToday = (date: string) => vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${date}T15:00:00Z`) });
const api = (method: string, path = '/', body?: object, ctx: Partial<Ctx> = {}) =>
    requestAs({ businessId: A, userId: USER, ...ctx }, productsRouter, method, path, body);
const LOSS = { reason: 'expired', quantity: 1, isOpen: false, note: null };

async function create(change: object = {}) {
    const values = { tracking: 'container', name: 'Esmalte', quantity: 3, openQuantity: 2, stockMin: null, ...change };
    const { status, body } = await api('POST', '/', values);
    expect(status).toBe(201);
    return body as ProductView;
}
const movements = async (id: string) => (await api('GET', `/${id}/movements`)).body.items as MovementView[];

describe('pérdidas', () => {
    it('perder uno nuevo baja nuevos y uno empezado baja empezados', async () => {
        setToday('2027-01-05');
        const { id } = await create();
        expect((await api('POST', `/${id}/losses`, { ...LOSS, quantity: 2, note: ' Se cayó ' })).body).toMatchObject({ stock: 1, openCount: 2 });
        expect((await api('POST', `/${id}/losses`, { ...LOSS, isOpen: true })).body).toMatchObject({ stock: 1, openCount: 1 });
        const [open, unopened, initial] = await movements(id);
        expect(unopened).toEqual({
            id: unopened!.id,
            kind: 'loss',
            quantity: -2,
            openQuantity: 0,
            reason: 'expired',
            note: 'Se cayó',
            supplier: null,
            client: null,
            occurredOn: '2027-01-05',
            isReversal: false,
            canVoid: true,
        });
        expect(open).toMatchObject({ quantity: 0, openQuantity: -1, note: null });
        expect(initial).toMatchObject({ kind: 'initial', quantity: 3, openQuantity: 2, canVoid: false });
    });

    it('no crea un gasto y queda valuada al último costo; la de un empezado, sin costo', async () => {
        const { id } = await create();
        await admin.update(products).set({ lastUnitCost: 8500 });
        await api('POST', `/${id}/losses`, LOSS);
        await api('POST', `/${id}/losses`, { ...LOSS, isOpen: true });
        const saved = await admin.select().from(stockMovements).where(eq(stockMovements.kind, 'loss'));
        expect(saved.map(({ openQuantity, unitCost }) => [openQuantity, unitCost]).sort()).toEqual([[-1, null], [0, 8500]]);
        expect(await admin.$count(expenses)).toBe(0);
    });

    it('anularla devuelve el stock una sola vez', async () => {
        const { id } = await create();
        await api('POST', `/${id}/losses`, { ...LOSS, isOpen: true, quantity: 2 });
        const [loss, initial] = await movements(id);
        const answers = await Promise.all([1, 2].map(() => api('PUT', `/${id}/losses/${loss!.id}/void`)));
        expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
        expect((await api('GET', `/${id}`)).body).toMatchObject({ stock: 3, openCount: 2 });
        const [reversal, voided] = await movements(id);
        expect(reversal).toMatchObject({ kind: 'loss', openQuantity: 2, isReversal: true, canVoid: false });
        expect(voided).toMatchObject({ isReversal: false, canVoid: false });
        for (const each of [reversal!, initial!]) {
            expect(await api('PUT', `/${id}/losses/${each.id}/void`)).toEqual({ status: 409, body: { code: 'movement_closed' } });
        }
        expect((await api('PUT', `/${id}/losses/${crypto.randomUUID()}/void`)).status).toBe(404);
    });

    it('por cantidad no hay empezados, y por envase van enteros', async () => {
        const { id } = await create({ tracking: 'amount', unit: 'ml', quantity: 100.5 });
        expect((await api('POST', `/${id}/losses`, { ...LOSS, quantity: 0.3 })).body.stock).toBe(100.2);
        expect((await api('POST', `/${id}/losses`, { ...LOSS, isOpen: true })).status).toBe(400);
        const container = await create();
        expect((await api('POST', `/${container.id}/losses`, { ...LOSS, quantity: 0.5 })).status).toBe(400);
        expect((await api('POST', `/${container.id}/losses`, { ...LOSS, quantity: 0 })).status).toBe(400);
        // Aunque no alcance: se corrige después.
        expect((await api('POST', `/${container.id}/losses`, { ...LOSS, quantity: 5 })).body.stock).toBe(-2);
    });
});

describe('corrección y movimientos', () => {
    it('corregir guarda la diferencia, y sin diferencia no guarda nada', async () => {
        const { id } = await create();
        expect((await api('PUT', `/${id}/count`, { quantity: 4, openQuantity: 2 })).body).toMatchObject({ stock: 4, openCount: 2 });
        expect((await movements(id))[0]).toMatchObject({ kind: 'adjustment', quantity: 1, openQuantity: 0 });
        expect((await api('PUT', `/${id}/count`, { quantity: 4, openQuantity: 2 })).status).toBe(200);
        expect(await movements(id)).toHaveLength(2);
        expect((await api('PUT', `/${id}/count`, { quantity: -1, openQuantity: 2 })).status).toBe(400);
        expect((await api('PUT', `/${id}/count`, { quantity: 1 })).status).toBe(400);
        const amount = await create({ tracking: 'amount', unit: 'g' });
        expect((await api('PUT', `/${amount.id}/count`, { quantity: 1.5, openQuantity: 0 })).body.stock).toBe(1.5);
        expect((await api('PUT', `/${amount.id}/count`, { quantity: 1.5, openQuantity: 1 })).status).toBe(400);
    });

    it('trae 20 y avisa que hay más', async () => {
        const { id } = await create();
        for (let i = 0; i < 19; i++) await api('PUT', `/${id}/count`, { quantity: i, openQuantity: 0 });
        expect((await api('GET', `/${id}/movements`)).body).toMatchObject({ hasMore: false, items: { length: 20 } });
        await api('PUT', `/${id}/count`, { quantity: 50, openQuantity: 0 });
        const { body } = await api('GET', `/${id}/movements`);
        expect([body.items.length, body.hasMore, body.items[0].quantity]).toEqual([20, true, 32]);
    });

    it('por fecha trae los de ese día y el anterior con movimientos', async () => {
        setToday('2027-01-02');
        const { id } = await create();
        setToday('2027-01-05');
        await api('POST', `/${id}/losses`, LOSS);
        await api('POST', `/${id}/losses`, { ...LOSS, isOpen: true });
        const day = async (date: string) => (await api('GET', `/${id}/movements/${date}`)).body;
        expect(await day('2027-01-05')).toMatchObject({ items: [{ openQuantity: -1 }, { quantity: -1 }], previousDate: '2027-01-02' });
        expect(await day('2027-01-04')).toEqual({ items: [], previousDate: '2027-01-02' });
        expect(await day('2027-01-02')).toMatchObject({ items: [{ kind: 'initial' }], previousDate: null });
        expect((await api('GET', `/${id}/movements/ayer`)).status).toBe(400);
    });

    it('son solo de quien administra, y otro negocio no los ve', async () => {
        const { id } = await create();
        const requests = [
            ['POST', `/${id}/losses`, LOSS],
            ['PUT', `/${id}/losses/${id}/void`, undefined],
            ['PUT', `/${id}/count`, { quantity: 1, openQuantity: 1 }],
            ['GET', `/${id}/movements`, undefined],
            ['GET', `/${id}/movements/2027-01-05`, undefined],
        ] as const;
        for (const [method, path, body] of requests) {
            expect((await api(method, path, body, { role: 'professional' })).body).toEqual({ code: 'owner_only' });
            expect((await api(method, path, body, { businessId: B })).status).toBe(404);
            const expired = await api(method, path, body, { access: { readOnly: true } as Ctx['access'] });
            expect(expired.status).toBe(method === 'GET' ? 200 : 403);
        }
    });
});
