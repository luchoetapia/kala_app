import {
    type CreateExpense,
    createExpenseSchema,
    type ExpenseView,
    monthSchema,
    type PayExpense,
    payExpenseSchema,
    type UpdateExpense,
    updateExpenseSchema,
} from '@kala_app/shared';
import { z } from 'zod';

import { assertOwner, assertWritable } from '../access/assert.js';
import type { Ctx } from '../business/context.js';
import { getToday } from '../business/getToday.js';
import { ConflictError } from '../ConflictError.js';
import { type Tx, withBusiness } from '../db/withBusiness.js';
import { assertCategoryAvailable } from './categoryRepository.js';
import { Expense } from './Expense.js';
import { findExpenseForUpdate, findExpenseView, insertExpense, listExpenses, updateExpense } from './expenseRepository.js';
import { createDueExpenses } from './recurringExpenseService.js';

const querySchema = z.object({ month: monthSchema });

/** Los de un mes, sin los anulados. */
export function getExpenses(ctx: Ctx, query: z.input<typeof querySchema>): Promise<ExpenseView[]> {
    assertOwner(ctx);
    const { month } = querySchema.parse(query);
    return withBusiness(ctx.businessId, async (tx) => {
        const today = await getToday(tx, ctx.businessId);
        // Con el plan vencido solo se consulta.
        if (!ctx.access.readOnly) await createDueExpenses(tx, ctx.businessId, today);
        return listExpenses(tx, month, today);
    });
}

export async function createExpense(ctx: Ctx, input: CreateExpense) {
    assertOwner(ctx);
    assertWritable(ctx);
    const values = createExpenseSchema.parse(input);
    return withBusiness(ctx.businessId, async (tx) => {
        await assertCategoryAvailable(tx, values.categoryId);
        if (values.status === 'paid') await assertNotFuture(tx, ctx.businessId, values.paidOn);
        const expense = Expense.create(values, ctx.userId);
        await insertExpense(tx, ctx.businessId, expense);
        return (await findExpenseView(tx, expense.id))!;
    });
}

/** Solo uno pendiente. null si el negocio no lo tiene. */
export function editExpense(ctx: Ctx, id: string, input: UpdateExpense) {
    return change(ctx, id, async (tx, current) => {
        assertNotFromPurchase(current);
        const changes = updateExpenseSchema.parse(input);
        const { categoryId } = changes;
        if (categoryId && categoryId !== current.values.categoryId) await assertCategoryAvailable(tx, categoryId);
        return current.edit(changes);
    });
}

/** null si el negocio no lo tiene. */
export function payExpense(ctx: Ctx, id: string, input: PayExpense) {
    return change(ctx, id, async (tx, current) => {
        const payment = payExpenseSchema.parse(input);
        await assertNotFuture(tx, ctx.businessId, payment.paidOn);
        return current.pay(payment);
    });
}

/** null si el negocio no lo tiene. */
export const voidExpense = (ctx: Ctx, id: string) =>
    change(ctx, id, async (_tx, current) => {
        assertNotFromPurchase(current);
        return current.void(ctx.userId);
    });

/** El de una compra se cambia anulando la compra, que también corrige el stock. */
function assertNotFromPurchase({ values }: Expense) {
    if (values.purchaseId) throw new ConflictError('expense_from_purchase');
}

async function change(ctx: Ctx, id: string, next: (tx: Tx, current: Expense) => Promise<Expense>) {
    assertOwner(ctx);
    assertWritable(ctx);
    const expenseId = z.uuid().parse(id);
    return withBusiness(ctx.businessId, async (tx) => {
        const current = await findExpenseForUpdate(tx, expenseId);
        if (!current) return null;
        await updateExpense(tx, await next(tx, current));
        return findExpenseView(tx, expenseId);
    });
}

/** Lo que se va a pagar más adelante se carga como pendiente. */
async function assertNotFuture(tx: Tx, businessId: string, paidOn: string) {
    if (paidOn <= (await getToday(tx, businessId))) return;
    throw new z.ZodError([{ code: 'custom', path: ['paidOn'], message: 'No puede ser un día que todavía no llegó', input: paidOn }]);
}
