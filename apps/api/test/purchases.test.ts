import type { ExpenseView, ProductView } from '@kala_app/shared';
import { eq, inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, inject, it, vi } from 'vitest';

import type { Ctx } from '../src/business/context.js';
import { pool } from '../src/db/client.js';
import { businesses, users } from '../src/db/schema/auth.js';
import { expenseCategories, expenses } from '../src/db/schema/expenses.js';
import { products, purchases, stockMovements, suppliers } from '../src/db/schema/stock.js';
import { withBusiness } from '../src/db/withBusiness.js';
import { createInitialCategories } from '../src/expenses/initialCategories.js';
import { expensesRouter } from '../src/routes/expenses.js';
import { productsRouter } from '../src/routes/products.js';
import { purchasesRouter } from '../src/routes/purchases.js';
import { suppliersRouter } from '../src/routes/suppliers.js';
import { requestAs } from './requestAs.js';

const adminPool = new Pool({ connectionString: inject('testAdminUrl') });
const admin = drizzle(adminPool);

const A = 'purchases-a';
const B = 'purchases-b';
const USER = 'purchases-user';

beforeAll(async () => {
    await admin.insert(businesses).values([A, B].map((id) => ({ id, name: id, slug: id, createdAt: new Date() })));
    await admin.insert(users).values({ id: USER, name: 'Bel', email: 'purchases@example.com', emailVerified: true });
    await withBusiness(A, (tx) => createInitialCategories(tx, A));
});
beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-05T15:00:00Z') });
});
afterEach(async () => {
    vi.useRealTimers();
    for (const table of [expenses, stockMovements, purchases, products, suppliers]) await admin.delete(table);
});
afterAll(async () => {
    await admin.delete(businesses).where(inArray(businesses.id, [A, B]));
    await admin.delete(users).where(eq(users.id, USER));
    await adminPool.end();
    await pool.end();
});

const as =
    (router: Parameters<typeof requestAs>[1]) =>
    (method: string, path = '/', body?: object, ctx: Partial<Ctx> = {}) =>
        requestAs({ businessId: A, userId: USER, ...ctx }, router, method, path, body);
const productsApi = as(productsRouter);
const purchasesApi = as(purchasesRouter);
const suppliersApi = as(suppliersRouter);
const expensesApi = as(expensesRouter);

let product: ProductView;
beforeEach(async () => {
    const values = { tracking: 'container', name: 'Esmalte rojo', quantity: 1, openQuantity: 0, stockMin: null };
    product = (await productsApi('POST', '/', values)).body;
});

const PAID = { status: 'paid', method: 'transfer' };
const purchase = (change: object = {}) => ({
    productId: product.id,
    quantity: 4,
    totalCost: 34_000,
    purchasedOn: '2027-01-05',
    supplier: null,
    payment: PAID,
    ...change,
});
async function buy(change: object = {}) {
    const { status, body } = await purchasesApi('POST', '/', purchase(change));
    expect(status).toBe(201);
    return body as ExpenseView;
}
const current = async () => (await productsApi('GET', `/${product.id}`)).body as ProductView;
const month = async () => (await expensesApi('GET', '/?month=2027-01')).body as ExpenseView[];

describe('compras', () => {
    it('sube el stock y crea su gasto en Insumos', async () => {
        const expense = await buy({ supplier: 'Distribuidora Sur', purchasedOn: '2027-01-04' });
        expect(await current()).toMatchObject({ stock: 5, openCount: 0, lastUnitCost: 8500, canDelete: false });
        expect(expense).toMatchObject({
            category: { name: 'Insumos' },
            description: 'Esmalte rojo',
            amount: 34_000,
            status: 'paid',
            paidOn: '2027-01-04',
            dueOn: null,
            method: 'transfer',
            purchase: { productId: product.id, quantity: 4, unit: null, supplier: 'Distribuidora Sur', purchasedOn: '2027-01-04' },
        });
        expect(await month()).toEqual([expense]);
        expect((await productsApi('GET', `/${product.id}/movements/2027-01-04`)).body.items).toMatchObject([
            { kind: 'purchase', quantity: 4, openQuantity: 0, supplier: 'Distribuidora Sur', canVoid: false },
        ]);
    });

    it('pendiente queda para pagar, y al pagarla conserva el monto', async () => {
        const { id } = await buy({ payment: { status: 'pending', dueOn: '2027-01-20' } });
        expect((await month())[0]).toMatchObject({ status: 'pending', dueOn: '2027-01-20', paidOn: null, isEstimated: false });
        const payment = { amount: 1, method: 'cash', paidOn: '2027-01-05' };
        expect((await expensesApi('PUT', `/${id}/payment`, payment)).body).toMatchObject({ status: 'paid', amount: 34_000 });
    });

    it('reutiliza el proveedor aunque cambien mayúsculas o acentos', async () => {
        await buy({ supplier: 'Química Belén' });
        await buy({ supplier: ' quimica belen ' });
        await buy({ supplier: 'Color Express' });
        expect((await suppliersApi('GET')).body).toEqual(['Color Express', 'Química Belén']);
        expect(await admin.$count(suppliers)).toBe(2);
    });

    it('una con fecha anterior suma stock, pero no pisa el último costo', async () => {
        await buy();
        await buy({ purchasedOn: '2026-12-10', totalCost: 4000 });
        expect(await current()).toMatchObject({ stock: 9, lastUnitCost: 8500 });
    });

    it('anularla revierte stock, gasto y último costo, una sola vez', async () => {
        await buy({ purchasedOn: '2026-12-10', totalCost: 4000 });
        const { purchase: bought } = await buy();
        await productsApi('PUT', `/${product.id}/count`, { quantity: 2, openQuantity: 0 });
        const answers = await Promise.all([1, 2].map(() => purchasesApi('PUT', `/${bought!.id}/void`)));
        expect(answers.map(({ status }) => status).sort()).toEqual([204, 409]);
        // Ya se habían usado: queda en negativo, no se traba.
        expect(await current()).toMatchObject({ stock: -2, lastUnitCost: 1000 });
        expect(await month()).toEqual([]);
        const [voided] = await admin.select().from(expenses).where(eq(expenses.purchaseId, bought!.id));
        expect(voided).toMatchObject({ voidedBy: USER, status: 'paid' });
        expect((await productsApi('GET', `/${product.id}/movements`)).body.items[0]).toMatchObject({
            kind: 'purchase',
            quantity: -4,
            isReversal: true,
        });
        expect(await purchasesApi('PUT', `/${bought!.id}/void`)).toEqual({ status: 409, body: { code: 'purchase_closed' } });
    });

    it('al anular la única, el insumo queda sin costo', async () => {
        const { purchase: bought } = await buy();
        await purchasesApi('PUT', `/${bought!.id}/void`);
        expect((await current()).lastUnitCost).toBeNull();
    });

    it('dos a la vez suman las dos', async () => {
        await Promise.all([buy(), buy(), buy()]);
        expect((await current()).stock).toBe(13);
    });

    it('su gasto no se edita ni se anula solo', async () => {
        const { id } = await buy({ payment: { status: 'pending', dueOn: '2027-01-20' } });
        const closed = { status: 409, body: { code: 'expense_from_purchase' } };
        expect(await expensesApi('PATCH', `/${id}`, { amount: 1 })).toEqual(closed);
        expect(await expensesApi('PUT', `/${id}/void`)).toEqual(closed);
    });

    it('si falla el gasto, no queda la compra', async () => {
        await admin.update(expenseCategories).set({ isSystem: false });
        expect((await purchasesApi('POST', '/', purchase({ supplier: 'Nuevo' }))).status).toBe(500);
        await admin.update(expenseCategories).set({ isSystem: true }).where(eq(expenseCategories.name, 'Insumos'));
        expect(await current()).toMatchObject({ stock: 1, lastUnitCost: null });
        expect([await admin.$count(purchases), await admin.$count(suppliers)]).toEqual([0, 0]);
    });

    it.each([
        ['fecha futura', { purchasedOn: '2027-01-06' }],
        ['medio envase', { quantity: 0.5 }],
        ['sin cantidad', { quantity: 0 }],
        ['sin costo', { totalCost: 0 }],
        ['pagada sin medio', { payment: { status: 'paid' } }],
        ['pendiente sin vencimiento', { payment: { status: 'pending' } }],
        ['sin insumo', { productId: undefined }],
    ])('rechaza: %s', async (_, change) => {
        expect((await purchasesApi('POST', '/', purchase(change))).status).toBe(400);
        expect((await current()).stock).toBe(1);
    });

    it('son solo de quien administra, y no de un insumo inactivo ni de otro negocio', async () => {
        const { purchase: bought } = await buy();
        const requests = [['POST', '/', purchase()], ['PUT', `/${bought!.id}/void`, undefined]] as const;
        for (const [method, path, body] of requests) {
            expect((await purchasesApi(method, path, body, { role: 'professional' })).body).toEqual({ code: 'owner_only' });
            const expired = { access: { readOnly: true } as Ctx['access'] };
            expect((await purchasesApi(method, path, body, expired)).body).toEqual({ code: 'read_only' });
        }
        expect((await suppliersApi('GET', '/', undefined, { role: 'professional' })).status).toBe(403);
        const unavailable = { status: 409, body: { code: 'product_unavailable' } };
        expect(await purchasesApi('POST', '/', purchase(), { businessId: B })).toEqual(unavailable);
        expect((await purchasesApi('PUT', `/${bought!.id}/void`, undefined, { businessId: B })).status).toBe(404);
        await productsApi('PATCH', `/${product.id}`, { isActive: false });
        expect(await purchasesApi('POST', '/', purchase())).toEqual(unavailable);
    });
});
