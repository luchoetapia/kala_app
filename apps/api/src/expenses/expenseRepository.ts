import { dueDate, type ExpenseView, localMoment, monthOf } from '@kala_app/shared';
import { and, asc, between, desc, eq, isNull, lt, or, sql } from 'drizzle-orm';

import { businesses } from '../db/schema/auth.js';
import { expenseCategories, expenses } from '../db/schema/expenses.js';
import type { Tx } from '../db/withBusiness.js';
import { Expense } from './Expense.js';

// Reciben la transacción de withBusiness: RLS filtra por negocio.

/** El día que marca el calendario del negocio. */
export async function getToday(tx: Tx, businessId: string) {
    const [business] = await tx.select({ timezone: businesses.timezone }).from(businesses).where(eq(businesses.id, businessId));
    return localMoment(new Date(), business!.timezone).date;
}

const selectViews = (tx: Tx) =>
    tx
        .select({
            id: expenses.id,
            category: { id: expenseCategories.id, name: expenseCategories.name },
            description: expenses.description,
            amount: expenses.amount,
            status: expenses.status,
            dueOn: expenses.dueOn,
            paidOn: expenses.paidOn,
            method: expenses.method,
            isEstimated: sql<boolean>`${expenses.status} = 'pending' and ${expenses.recurringExpenseId} is not null`,
        })
        .from(expenses)
        .innerJoin(
            expenseCategories,
            and(eq(expenseCategories.businessId, expenses.businessId), eq(expenseCategories.id, expenses.categoryId)),
        );

/** Primero los pendientes, del que vence antes al último; después los pagados, del más nuevo al más viejo. */
export function listExpenses(tx: Tx, month: string, today: string): Promise<ExpenseView[]> {
    const first = `${month}-01`;
    const last = dueDate(month, 31);
    const isPending = eq(expenses.status, 'pending');
    return selectViews(tx)
        .where(
            and(
                isNull(expenses.voidedAt),
                or(
                    between(expenses.paidOn, first, last),
                    and(isPending, between(expenses.dueOn, first, last)),
                    // Lo que quedó sin pagar de antes no se pierde de vista al cambiar de mes.
                    month === monthOf(today) ? and(isPending, lt(expenses.dueOn, first)) : undefined,
                ),
            ),
        )
        .orderBy(
            desc(expenses.status),
            sql`case when ${isPending} then ${expenses.dueOn} end`,
            desc(expenses.paidOn),
            desc(expenses.createdAt),
            asc(expenses.id),
        );
}

export async function findExpenseView(tx: Tx, id: string): Promise<ExpenseView | null> {
    const [view] = await selectViews(tx).where(eq(expenses.id, id));
    return view ?? null;
}

export async function findExpenseForUpdate(tx: Tx, id: string) {
    const [row] = await tx.select().from(expenses).where(eq(expenses.id, id)).for('update');
    return row ? new Expense(row.id, row) : null;
}

export async function insertExpense(tx: Tx, businessId: string, { id, values }: Expense) {
    await tx.insert(expenses).values({ ...values, businessId, id, source: 'panel' });
}

export async function updateExpense(tx: Tx, { id, values }: Expense) {
    const { categoryId, description, amount, status, dueOn, paidOn, method, voidedAt, voidedBy } = values;
    await tx
        .update(expenses)
        .set({ categoryId, description, amount, status, dueOn, paidOn, method, voidedAt, voidedBy })
        .where(eq(expenses.id, id));
}
