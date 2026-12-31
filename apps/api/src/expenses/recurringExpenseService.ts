import { monthOf, recurringExpenseSchema, type RecurringExpenseValues } from '@kala_app/shared';
import { z } from 'zod';

import { assertOwner, assertWritable } from '../access/assert.js';
import type { Ctx } from '../business/context.js';
import { getToday } from '../business/getToday.js';
import { type Tx, withBusiness } from '../db/withBusiness.js';
import { assertCategoryAvailable } from './categoryRepository.js';
import { insertExpense } from './expenseRepository.js';
import { RecurringExpense } from './RecurringExpense.js';
import {
    findDueForUpdate,
    findRecurringExpenseForUpdate,
    findRecurringExpenseView,
    listRecurringExpenses,
    saveRecurringExpense,
} from './recurringExpenseRepository.js';

export async function getRecurringExpenses(ctx: Ctx) {
    assertOwner(ctx);
    return withBusiness(ctx.businessId, listRecurringExpenses);
}

export async function createRecurringExpense(ctx: Ctx, input: RecurringExpenseValues) {
    assertOwner(ctx);
    assertWritable(ctx);
    const values = recurringExpenseSchema.parse(input);
    return withBusiness(ctx.businessId, async (tx) => {
        await assertCategoryAvailable(tx, values.categoryId);
        const recurring = RecurringExpense.create(values, await getToday(tx, ctx.businessId));
        await saveRecurringExpense(tx, ctx.businessId, recurring);
        return findRecurringExpenseView(tx, recurring.id);
    });
}

/** null si el negocio no lo tiene. */
export async function editRecurringExpense(ctx: Ctx, id: string, input: Partial<RecurringExpenseValues>) {
    assertOwner(ctx);
    assertWritable(ctx);
    const recurringId = z.uuid().parse(id);
    return withBusiness(ctx.businessId, async (tx) => {
        const current = await findRecurringExpenseForUpdate(tx, recurringId);
        if (!current) return null;
        const edited = current.edit(input, await getToday(tx, ctx.businessId));
        const { categoryId } = edited.values;
        if (categoryId !== current.values.categoryId) await assertCategoryAvailable(tx, categoryId);
        await saveRecurringExpense(tx, ctx.businessId, edited);
        return findRecurringExpenseView(tx, recurringId);
    });
}

/** Crea los gastos de los meses que ya llegaron. Se llama al consultar: no hay una tarea programada. */
export async function createDueExpenses(tx: Tx, businessId: string, today: string) {
    const month = monthOf(today);
    for (const recurring of await findDueForUpdate(tx, month)) {
        const { created, updated } = recurring.createUntil(month);
        for (const expense of created) await insertExpense(tx, businessId, expense);
        await saveRecurringExpense(tx, businessId, updated);
    }
}
