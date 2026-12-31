import { createExpenseSchema, dueDate, type ExpenseView, nextMonth } from '@kala_app/shared';
import { eq, inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, inject, it, vi } from 'vitest';

import type { Ctx } from '../src/business/context.js';
import { pool } from '../src/db/client.js';
import { businesses, users } from '../src/db/schema/auth.js';
import { expenseCategories, expenses } from '../src/db/schema/expenses.js';
import { withBusiness } from '../src/db/withBusiness.js';
import { createInitialCategories } from '../src/expenses/initialCategories.js';
import { expenseCategoriesRouter } from '../src/routes/expenseCategories.js';
import { expensesRouter } from '../src/routes/expenses.js';
import { requestAs } from './requestAs.js';

const adminPool = new Pool({ connectionString: inject('testAdminUrl') });
const admin = drizzle(adminPool);

const A = 'expenses-a';
const B = 'expenses-b';
const USER = 'expenses-user';

beforeAll(async () => {
    await admin.insert(businesses).values([A, B].map((id) => ({ id, name: id, slug: id, createdAt: new Date() })));
    await admin.insert(users).values({ id: USER, name: 'Bel', email: 'expenses@example.com', emailVerified: true });
    await withBusiness(A, (tx) => createInitialCategories(tx, A));
});

afterAll(async () => {
    await admin.delete(businesses).where(inArray(businesses.id, [A, B]));
    await admin.delete(users).where(eq(users.id, USER));
    await adminPool.end();
    await pool.end();
});

describe('reglas de los gastos', () => {
    it('el día 31 pasa al último de un mes corto', () => {
        expect(dueDate('2027-02', 31)).toBe('2027-02-28');
        expect(dueDate('2028-02', 31)).toBe('2028-02-29');
        expect(dueDate('2027-01', 5)).toBe('2027-01-05');
        expect(nextMonth('2026-12')).toBe('2027-01');
        expect(nextMonth('2027-01')).toBe('2027-02');
    });

    const pending = { categoryId: crypto.randomUUID(), description: 'Luz', amount: 100, status: 'pending', dueOn: '2027-01-10' };
    it.each([
        ['pendiente sin vencimiento', { dueOn: undefined }],
        ['pagado sin medio', { status: 'paid', paidOn: '2027-01-10' }],
        ['monto en cero', { amount: 0 }],
        ['tres decimales', { amount: 10.123 }],
        ['sin detalle', { description: ' ' }],
    ])('rechaza: %s', (_, change) => {
        expect(createExpenseSchema.safeParse(pending).success).toBe(true);
        expect(createExpenseSchema.safeParse({ ...pending, ...change }).success).toBe(false);
    });
});

describe('categorías iniciales', () => {
    it('otro negocio no las ve y no se pueden borrar', async () => {
        expect(await withBusiness(A, (tx) => tx.select().from(expenseCategories))).toHaveLength(6);
        expect(await withBusiness(B, (tx) => tx.select().from(expenseCategories))).toEqual([]);
        await expect(
            withBusiness(A, (tx) => tx.delete(expenseCategories).where(eq(expenseCategories.businessId, A))),
        ).rejects.toEqual(expect.objectContaining({ cause: expect.objectContaining({ code: '42501' }) }));
    });
});

const owner = { businessId: A, userId: USER };
const api = (method: string, path = '/', body?: object, ctx: Partial<Ctx> = {}) =>
    requestAs({ ...owner, ...ctx }, expensesRouter, method, path, body);
const categoriesApi = (method: string, path = '/', body?: object, ctx: Partial<Ctx> = {}) =>
    requestAs({ ...owner, ...ctx }, expenseCategoriesRouter, method, path, body);

async function categoryId(name: string) {
    const { body } = await categoriesApi('GET');
    return body.find((category: { name: string }) => category.name === name).id as string;
}

/** Solo el reloj: las conexiones a la base necesitan los temporizadores reales. */
const setNow = (at: string) => vi.useFakeTimers({ toFake: ['Date'], now: new Date(at) });

describe('/expense-categories', () => {
    it('se agregan al final, se renombran y se desactivan, salvo Insumos', async () => {
        const { status, body: created } = await categoriesApi('POST', '/', { name: ' Publicidad ', isActive: true });
        expect([status, created.name, created.isSystem]).toEqual([201, 'Publicidad', false]);
        expect((await categoriesApi('GET')).body.map(({ name }: { name: string }) => name).at(-1)).toBe('Publicidad');

        const edited = await categoriesApi('PATCH', `/${created.id}`, { name: 'Redes', isActive: false });
        expect(edited).toEqual({ status: 200, body: { id: created.id, name: 'Redes', isActive: false, isSystem: false } });

        expect(await categoriesApi('PATCH', `/${await categoryId('Insumos')}`, { name: 'Otra' })).toEqual({
            status: 409,
            body: { code: 'category_protected' },
        });
        expect((await categoriesApi('PATCH', `/${created.id}`, { name: 'X' }, { businessId: B })).status).toBe(404);
    });
});

describe('/expenses', () => {
    afterEach(async () => {
        vi.useRealTimers();
        await admin.delete(expenses);
    });

    const pay = { amount: 51_200.5, method: 'transfer', paidOn: '2027-01-05' };
    async function create(description: string, change: object = {}) {
        const { status, body } = await api('POST', '/', {
            categoryId: await categoryId('Alquiler'),
            description,
            amount: 1000,
            status: 'pending',
            dueOn: '2027-01-10',
            ...change,
        });
        expect(status).toBe(201);
        return body as ExpenseView;
    }
    const list = async (month: string) =>
        (await api('GET', `/?month=${month}`)).body.map((expense: ExpenseView) => expense.description);

    it('los pagados van en el mes del pago y los pendientes, en el del vencimiento y en el actual', async () => {
        setNow('2027-01-05T15:00:00Z');
        const paid = await create('Pagado', { status: 'paid', method: 'cash', paidOn: '2027-01-04' });
        expect(paid).toEqual({
            id: paid.id,
            category: { id: await categoryId('Alquiler'), name: 'Alquiler' },
            description: 'Pagado',
            amount: 1000,
            status: 'paid',
            dueOn: null,
            paidOn: '2027-01-04',
            method: 'cash',
            isEstimated: false,
            purchase: null,
        });
        await create('De enero', { dueOn: '2027-01-31' });
        await create('De febrero', { dueOn: '2027-02-01' });
        // En el actual está también lo que vence más adelante: la pantalla no llega a esos meses.
        expect(await list('2027-01')).toEqual(['De enero', 'De febrero', 'Pagado']);
        expect(await list('2027-02')).toEqual(['De febrero']);
    });

    it('lo que venció antes sigue a la vista en el mes actual', async () => {
        setNow('2027-01-05T15:00:00Z');
        await create('Olvidado', { dueOn: '2026-12-20' });
        expect(await list('2026-12')).toEqual(['Olvidado']);
        expect(await list('2027-01')).toEqual(['Olvidado']);
        expect(await list('2027-02')).toEqual([]);
        expect(await list('2026-11')).toEqual([]);
    });

    it('el mes actual es el del negocio, aunque en UTC ya sea otro', async () => {
        // En Buenos Aires todavía son las 22 del 31 de enero.
        setNow('2027-02-01T01:00:00Z');
        await create('Olvidado', { dueOn: '2026-12-20' });
        expect(await list('2027-01')).toEqual(['Olvidado']);
        expect(await list('2027-02')).toEqual([]);
    });

    it('al pagarlo queda el monto real; no se paga dos veces ni se edita después', async () => {
        setNow('2027-01-05T15:00:00Z');
        const { id } = await create('Luz');
        expect(await api('PATCH', `/${id}`, { description: 'Luz de enero', dueOn: '2027-01-12' })).toMatchObject({
            status: 200,
            body: { description: 'Luz de enero', amount: 1000, dueOn: '2027-01-12' },
        });
        expect((await api('PUT', `/${id}/payment`, { ...pay, paidOn: '2027-01-06' })).status).toBe(400);
        expect(await api('PUT', `/${id}/payment`, pay)).toMatchObject({
            status: 200,
            body: { ...pay, status: 'paid', dueOn: '2027-01-12' },
        });
        const closed = { status: 409, body: { code: 'expense_closed' } };
        expect(await api('PUT', `/${id}/payment`, { ...pay, amount: 1 })).toEqual(closed);
        expect(await api('PATCH', `/${id}`, { amount: 1 })).toEqual(closed);
        expect((await api('GET', '/?month=2027-01')).body[0].amount).toBe(51_200.5);
    });

    it('anularlo lo saca de la lista y guarda quién fue', async () => {
        setNow('2027-01-05T15:00:00Z');
        const { id } = await create('Pagado', { status: 'paid', method: 'cash', paidOn: '2027-01-04' });
        expect((await api('PUT', `/${id}/void`)).status).toBe(204);
        expect(await list('2027-01')).toEqual([]);
        const [saved] = await admin.select().from(expenses).where(eq(expenses.id, id));
        expect(saved).toMatchObject({ voidedBy: USER, voidedAt: new Date('2027-01-05T15:00:00Z'), createdBy: USER });
        expect(await api('PUT', `/${id}/void`)).toEqual({ status: 409, body: { code: 'expense_closed' } });
    });

    it('no se elige una categoría inactiva, pero se conserva la que se desactivó después', async () => {
        const { body: category } = await categoriesApi('POST', '/', { name: 'Vieja', isActive: true });
        const { id } = await create('Luz', { categoryId: category.id });
        await categoriesApi('PATCH', `/${category.id}`, { isActive: false });
        expect((await api('PATCH', `/${id}`, { amount: 5, categoryId: category.id })).status).toBe(200);

        const other = await create('Gas');
        const unavailable = { status: 409, body: { code: 'category_unavailable' } };
        expect(await api('PATCH', `/${other.id}`, { categoryId: category.id })).toEqual(unavailable);
        expect(await api('PATCH', `/${other.id}`, { categoryId: crypto.randomUUID() })).toEqual(unavailable);
    });

    it('solo los ve y los carga quien administra; con el plan vencido, se consulta', async () => {
        const { id } = await create('Luz');
        const requests = [
            ['POST', '/', {}],
            ['PATCH', `/${id}`, { amount: 1 }],
            ['PUT', `/${id}/payment`, pay],
            ['PUT', `/${id}/void`, undefined],
        ] as const;
        const expired = { access: { readOnly: true } as Ctx['access'] };
        for (const [method, path, body] of requests) {
            expect(await api(method, path, body, { role: 'professional' })).toEqual({ status: 403, body: { code: 'owner_only' } });
            expect(await api(method, path, body, expired)).toEqual({ status: 403, body: { code: 'read_only' } });
        }
        expect((await api('GET', '/?month=2027-01', undefined, { role: 'professional' })).status).toBe(403);
        expect((await categoriesApi('GET', '/', undefined, { role: 'professional' })).status).toBe(403);
        expect((await api('GET', '/?month=2027-01', undefined, expired)).status).toBe(200);

        for (const [method, path, body] of requests.slice(1)) {
            expect((await api(method, path, body, { businessId: B })).status).toBe(404);
        }
        expect((await api('GET', '/?month=2027-13')).status).toBe(400);
    });
});
