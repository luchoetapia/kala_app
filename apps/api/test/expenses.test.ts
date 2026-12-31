import { createExpenseSchema, dueDate, nextMonth } from '@kala_app/shared';
import { eq, inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';

import { pool } from '../src/db/client.js';
import { businesses } from '../src/db/schema/auth.js';
import { expenseCategories } from '../src/db/schema/expenses.js';
import { withBusiness } from '../src/db/withBusiness.js';
import { createInitialCategories } from '../src/expenses/initialCategories.js';

const adminPool = new Pool({ connectionString: inject('testAdminUrl') });
const admin = drizzle(adminPool);

const A = 'expenses-a';
const B = 'expenses-b';

beforeAll(async () => {
    await admin.insert(businesses).values([A, B].map((id) => ({ id, name: id, slug: id, createdAt: new Date() })));
    await withBusiness(A, (tx) => createInitialCategories(tx, A));
});

afterAll(async () => {
    await admin.delete(businesses).where(inArray(businesses.id, [A, B]));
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
