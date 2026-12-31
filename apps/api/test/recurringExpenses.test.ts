import { type ExpenseView, type RecurringExpenseView, upcomingExpenses } from '@kala_app/shared';
import { inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, inject, it, vi } from 'vitest';

import type { Ctx } from '../src/business/context.js';
import { pool } from '../src/db/client.js';
import { businesses, users } from '../src/db/schema/auth.js';
import { expenseCategories, expenses, recurringExpenses } from '../src/db/schema/expenses.js';
import { withBusiness } from '../src/db/withBusiness.js';
import { createInitialCategories } from '../src/expenses/initialCategories.js';
import { expensesRouter } from '../src/routes/expenses.js';
import { recurringExpensesRouter } from '../src/routes/recurringExpenses.js';
import { requestAs } from './requestAs.js';

const adminPool = new Pool({ connectionString: inject('testAdminUrl') });
const admin = drizzle(adminPool);

const A = 'recurring-a';
const B = 'recurring-b';
const USER = 'recurring-user';
let rent: string;

beforeAll(async () => {
    await admin.insert(businesses).values([A, B].map((id) => ({ id, name: id, slug: id, createdAt: new Date() })));
    await admin.insert(users).values({ id: USER, name: 'Bel', email: 'recurring@example.com', emailVerified: true });
    await withBusiness(A, (tx) => createInitialCategories(tx, A));
    rent = (await admin.select().from(expenseCategories)).find(({ name }) => name === 'Alquiler')!.id;
});
afterEach(async () => {
    vi.useRealTimers();
    await admin.delete(expenses);
    await admin.delete(recurringExpenses);
});
afterAll(async () => {
    await admin.delete(businesses).where(inArray(businesses.id, [A, B]));
    await admin.delete(users).where(inArray(users.id, [USER]));
    await adminPool.end();
    await pool.end();
});

/** El mediodía de ese día en Buenos Aires. */
const setToday = (date: string) => vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${date}T15:00:00Z`) });
const api = (method: string, path = '/', body?: object, ctx: Partial<Ctx> = {}) =>
    requestAs({ businessId: A, userId: USER, ...ctx }, recurringExpensesRouter, method, path, body);
const list = (month: string, ctx: Partial<Ctx> = {}): Promise<{ body: ExpenseView[] }> =>
    requestAs({ businessId: A, userId: USER, ...ctx }, expensesRouter, 'GET', `/?month=${month}`);
const dueDays = async (month: string) => (await list(month)).body.map(({ dueOn }) => dueOn);

async function create(dayOfMonth: number, change: object = {}) {
    const values = { categoryId: rent, description: 'Alquiler', estimatedAmount: 380_000, dayOfMonth, isActive: true, ...change };
    const { status, body } = await api('POST', '/', values);
    expect(status).toBe(201);
    return body as RecurringExpenseView;
}

describe('gastos fijos', () => {
    it('empieza siempre este mes, aunque el día ya haya pasado', async () => {
        setToday('2027-01-05');
        await create(10);
        await create(5);
        await create(3);
        expect((await list('2027-01')).body).toMatchObject([
            { dueOn: '2027-01-03', status: 'pending', isEstimated: true, amount: 380_000, category: { id: rent, name: 'Alquiler' } },
            { dueOn: '2027-01-05' },
            { dueOn: '2027-01-10' },
        ]);
    });

    it('el día 31 vence el último de cada mes', async () => {
        setToday('2027-01-31');
        await create(31);
        setToday('2027-03-01');
        expect(await dueDays('2027-03')).toEqual(['2027-01-31', '2027-02-28', '2027-03-31']);
    });

    it('crea los meses que nadie abrió, una sola vez', async () => {
        setToday('2027-01-05');
        await create(10);
        await list('2027-01');
        setToday('2027-04-15');
        // Aunque se mire otro mes, quedan creados los de todos.
        expect(await dueDays('2027-02')).toEqual(['2027-02-10']);
        const all = ['2027-01-10', '2027-02-10', '2027-03-10', '2027-04-10'];
        expect(await dueDays('2027-04')).toEqual(all);
        expect(await dueDays('2027-04')).toEqual(all);
        expect(await dueDays('2027-05')).toEqual([]);
    });

    it('dos consultas a la vez crean uno solo', async () => {
        setToday('2027-01-05');
        await create(10);
        await Promise.all([list('2027-01'), list('2027-01'), list('2027-01')]);
        expect(await admin.$count(expenses)).toBe(1);
    });

    it('el anulado no vuelve, y cambiar el gasto fijo no toca el pendiente', async () => {
        setToday('2027-01-05');
        const { id } = await create(10);
        const [expense] = (await list('2027-01')).body;
        expect(await api('PATCH', `/${id}`, { estimatedAmount: 400_000 })).toMatchObject({ status: 200, body: { estimatedAmount: 400_000 } });
        expect((await list('2027-01')).body[0]!.amount).toBe(380_000);

        await requestAs({ businessId: A, userId: USER }, expensesRouter, 'PUT', `/${expense!.id}/void`);
        expect(await dueDays('2027-01')).toEqual([]);
        setToday('2027-02-01');
        expect((await list('2027-02')).body.map(({ amount }) => amount)).toEqual([400_000]);
    });

    it('al reactivarlo no crea los meses en que estuvo inactivo ni repite el del mes', async () => {
        setToday('2027-02-05');
        const { id } = await create(10);
        await list('2027-02');
        await api('PATCH', `/${id}`, { isActive: false });
        await api('PATCH', `/${id}`, { isActive: true });
        expect(await dueDays('2027-02')).toEqual(['2027-02-10']);

        await api('PATCH', `/${id}`, { isActive: false });
        setToday('2027-06-15');
        await list('2027-06');
        await api('PATCH', `/${id}`, { isActive: true });
        expect(await dueDays('2027-06')).toEqual(['2027-02-10', '2027-06-10']);
    });

    it('lo del mes que viene se calcula con los activos, por vencimiento, sin crear nada', async () => {
        setToday('2027-01-05');
        await create(31, { description: 'Luz' });
        await create(5);
        await create(1, { description: 'Viejo', isActive: false });
        const { body } = await api('GET');
        expect(upcomingExpenses(body, '2027-02')).toMatchObject([
            { description: 'Alquiler', dueOn: '2027-02-05', status: 'pending', isEstimated: true, amount: 380_000 },
            { description: 'Luz', dueOn: '2027-02-28' },
        ]);
        expect(await admin.$count(expenses)).toBe(0);
    });

    it('con el plan vencido se consulta, pero no se crea nada', async () => {
        setToday('2027-01-05');
        const { id } = await create(10);
        const expired = { access: { readOnly: true } as Ctx['access'] };
        expect((await list('2027-01', expired)).body).toEqual([]);
        expect((await api('GET', '/', undefined, expired)).body).toHaveLength(1);
        expect((await api('PATCH', `/${id}`, { isActive: false }, expired)).body).toEqual({ code: 'read_only' });
        expect((await api('GET', '/', undefined, { role: 'professional' })).body).toEqual({ code: 'owner_only' });
        expect((await api('PATCH', `/${id}`, { isActive: false }, { businessId: B })).status).toBe(404);
        expect((await api('PATCH', `/${id}`, { dayOfMonth: 32 })).status).toBe(400);
        expect((await api('PATCH', `/${id}`, { categoryId: crypto.randomUUID() })).body).toEqual({ code: 'category_unavailable' });
    });
});
