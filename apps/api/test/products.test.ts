import type { ProductView } from '@kala_app/shared';
import { eq, inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, inject, it } from 'vitest';

import type { Ctx } from '../src/business/context.js';
import { pool } from '../src/db/client.js';
import { businesses, users } from '../src/db/schema/auth.js';
import { products, stockMovements } from '../src/db/schema/stock.js';
import { productsRouter } from '../src/routes/products.js';
import { requestAs } from './requestAs.js';

const adminPool = new Pool({ connectionString: inject('testAdminUrl') });
const admin = drizzle(adminPool);

const A = 'products-a';
const B = 'products-b';
const USER = 'products-user';

beforeAll(async () => {
    await admin.insert(businesses).values([A, B].map((id) => ({ id, name: id, slug: id, createdAt: new Date() })));
    await admin.insert(users).values({ id: USER, name: 'Bel', email: 'products@example.com', emailVerified: true });
});
afterEach(async () => {
    await admin.delete(products);
});
afterAll(async () => {
    await admin.delete(businesses).where(inArray(businesses.id, [A, B]));
    await admin.delete(users).where(eq(users.id, USER));
    await adminPool.end();
    await pool.end();
});

const api = (method: string, path = '/', body?: object, ctx: Partial<Ctx> = {}) =>
    requestAs({ businessId: A, userId: USER, ...ctx }, productsRouter, method, path, body);
const ENVASE = { tracking: 'container', name: 'Esmalte rojo', quantity: 2, openQuantity: 1, stockMin: 1 };
const CANTIDAD = { tracking: 'amount', name: 'Polvo', unit: 'kg', quantity: 0.5, stockMin: null };

async function create(input: object) {
    const { status, body } = await api('POST', '/', input);
    expect(status).toBe(201);
    return body as ProductView;
}
const names = async (query = '') => (await api('GET', `/${query}`)).body.items.map(({ name }: ProductView) => name);

describe('/products', () => {
    it('crear por envase deja nuevos y empezados, y una carga inicial', async () => {
        const product = await create(ENVASE);
        expect(product).toEqual({
            id: product.id,
            name: 'Esmalte rojo',
            tracking: 'container',
            unit: null,
            stock: 2,
            openCount: 1,
            stockMin: 1,
            isActive: true,
            isLow: false,
            lastUnitCost: null,
            averageUses: null,
            canDelete: true,
        });
        expect((await api('GET', `/${product.id}`)).body).toEqual(product);
        expect(await admin.select().from(stockMovements)).toMatchObject([
            { productId: product.id, kind: 'initial', quantity: 2, openQuantity: 1, createdBy: USER, source: 'panel' },
        ]);
    });

    it('por cantidad exige unidad y admite decimales; por envase, solo enteros', async () => {
        expect(await create(CANTIDAD)).toMatchObject({ unit: 'kg', stock: 0.5, openCount: 0, isLow: false });
        for (const wrong of [
            { ...CANTIDAD, unit: undefined },
            { ...CANTIDAD, quantity: -1 },
            { ...CANTIDAD, quantity: 0.125 },
            { ...ENVASE, quantity: 0.5 },
            { ...ENVASE, stockMin: 1.5 },
            { ...ENVASE, name: ' ' },
        ]) {
            expect((await api('POST', '/', wrong)).status).toBe(400);
        }
    });

    it('avisa al llegar al mínimo, contando solo los nuevos', async () => {
        await create(CANTIDAD);
        const { id } = await create({ ...ENVASE, quantity: 1, openQuantity: 3 });
        expect((await api('GET', `/${id}`)).body.isLow).toBe(true);
        expect(await names('?status=low')).toEqual(['Esmalte rojo']);
        await api('PATCH', `/${id}`, { isActive: false });
        expect(await names('?status=low')).toEqual([]);
    });

    it('busca sin acentos y separa los inactivos', async () => {
        await create({ ...CANTIDAD, name: 'Algodón' });
        const { id } = await create(ENVASE);
        expect(await names()).toEqual(['Algodón', 'Esmalte rojo']);
        expect(await names('?search=ALGODON')).toEqual(['Algodón']);
        expect(await api('PATCH', `/${id}`, { isActive: false, name: 'Esmalte viejo' })).toMatchObject({
            status: 200,
            body: { isActive: false, name: 'Esmalte viejo', stockMin: 1, stock: 2 },
        });
        expect(await names()).toEqual(['Algodón']);
        expect(await names('?status=inactive')).toEqual(['Esmalte viejo']);
        expect((await api('PATCH', `/${id}`, { stockMin: 0.5 })).status).toBe(400);
        // Lo que no se edita se ignora.
        expect((await api('PATCH', `/${id}`, { tracking: 'amount', unit: 'g', stock: 99 })).body).toMatchObject({
            tracking: 'container',
            unit: null,
            stock: 2,
        });
    });

    it('quien es profesional ve cantidades, pero no el costo ni modifica', async () => {
        const { id } = await create(ENVASE);
        await admin.update(products).set({ lastUnitCost: 8500 });
        expect((await api('GET', `/${id}`)).body.lastUnitCost).toBe(8500);
        const professional = { role: 'professional' } as const;
        const seen = { stock: 2, lastUnitCost: null, canDelete: false };
        expect((await api('GET', `/${id}`, undefined, professional)).body).toMatchObject(seen);
        expect((await api('GET', '/', undefined, professional)).body.items[0]).toMatchObject(seen);
        const expired = { access: { readOnly: true } as Ctx['access'] };
        for (const [method, path, body] of [['POST', '/', ENVASE], ['PATCH', `/${id}`, {}], ['DELETE', `/${id}`]] as const) {
            expect(await api(method, path, body, professional)).toEqual({ status: 403, body: { code: 'owner_only' } });
            expect(await api(method, path, body, expired)).toEqual({ status: 403, body: { code: 'read_only' } });
        }
        const inactive = { ...professional, isDeactivated: true };
        expect((await api('GET', '/', undefined, inactive)).body).toEqual({ code: 'professional_inactive' });
        expect((await api('GET', `/${id}`, undefined, inactive)).status).toBe(403);
    });

    it('se borra solo si tiene nada más que la carga inicial', async () => {
        const { id } = await create(ENVASE);
        const used = await create(CANTIDAD);
        await admin.insert(stockMovements).values({
            businessId: A,
            id: crypto.randomUUID(),
            productId: used.id,
            kind: 'adjustment',
            quantity: 1,
            openQuantity: 0,
            occurredOn: '2027-01-05',
            source: 'panel',
        });
        expect((await api('DELETE', `/${id}`)).status).toBe(204);
        expect((await api('GET', `/${id}`)).status).toBe(404);
        expect(await api('DELETE', `/${used.id}`)).toEqual({ status: 409, body: { code: 'product_in_use' } });
        expect((await api('GET', `/${used.id}`)).body.canDelete).toBe(false);
    });

    it('otro negocio no lo ve', async () => {
        const { id } = await create(ENVASE);
        const other = { businessId: B };
        expect((await api('GET', '/', undefined, other)).body).toEqual({ items: [], total: 0 });
        for (const [method, body] of [['GET'], ['PATCH', { name: 'X' }], ['DELETE']] as const) {
            expect((await api(method, `/${id}`, body, other)).status).toBe(404);
        }
    });
});
