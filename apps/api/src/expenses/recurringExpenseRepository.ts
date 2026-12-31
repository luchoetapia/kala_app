import type { RecurringExpenseView } from '@kala_app/shared';
import { and, asc, eq, lte } from 'drizzle-orm';

import { plain } from '../db/plain.js';
import { expenseCategories, recurringExpenses } from '../db/schema/expenses.js';
import type { Tx } from '../db/withBusiness.js';
import { RecurringExpense } from './RecurringExpense.js';

// Reciben la transacción de withBusiness: RLS filtra por negocio.

const selectViews = (tx: Tx) =>
    tx
        .select({
            id: recurringExpenses.id,
            categoryId: recurringExpenses.categoryId,
            category: { id: expenseCategories.id, name: expenseCategories.name },
            description: recurringExpenses.description,
            estimatedAmount: recurringExpenses.estimatedAmount,
            dayOfMonth: recurringExpenses.dayOfMonth,
            isActive: recurringExpenses.isActive,
        })
        .from(recurringExpenses)
        .innerJoin(
            expenseCategories,
            and(eq(expenseCategories.businessId, recurringExpenses.businessId), eq(expenseCategories.id, recurringExpenses.categoryId)),
        );

/** Todos, también los inactivos. */
export function listRecurringExpenses(tx: Tx): Promise<RecurringExpenseView[]> {
    return selectViews(tx).orderBy(asc(plain(recurringExpenses.description)), asc(recurringExpenses.id));
}

export async function findRecurringExpenseView(tx: Tx, id: string): Promise<RecurringExpenseView> {
    const [view] = await selectViews(tx).where(eq(recurringExpenses.id, id));
    return view!;
}

const toModel = (row: typeof recurringExpenses.$inferSelect) => new RecurringExpense(row.id, row, row.nextMonth);

export async function findRecurringExpenseForUpdate(tx: Tx, id: string) {
    const [row] = await tx.select().from(recurringExpenses).where(eq(recurringExpenses.id, id)).for('update');
    return row ? toModel(row) : null;
}

/** Los activos a los que les falta crear algún gasto hasta ese mes. Los bloquea, para que dos consultas no lo dupliquen. */
export async function findDueForUpdate(tx: Tx, month: string) {
    const rows = await tx
        .select()
        .from(recurringExpenses)
        .where(and(eq(recurringExpenses.isActive, true), lte(recurringExpenses.nextMonth, month)))
        .orderBy(asc(recurringExpenses.id))
        .for('update');
    return rows.map(toModel);
}

export async function saveRecurringExpense(tx: Tx, businessId: string, { id, values, nextMonth }: RecurringExpense) {
    const { categoryId, description, estimatedAmount, dayOfMonth, isActive } = values;
    const columns = { categoryId, description, estimatedAmount, dayOfMonth, isActive, nextMonth };
    await tx
        .insert(recurringExpenses)
        .values({ businessId, id, ...columns })
        .onConflictDoUpdate({ target: [recurringExpenses.businessId, recurringExpenses.id], set: columns });
}
