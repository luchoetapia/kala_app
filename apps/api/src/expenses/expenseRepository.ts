import { dueDate, type ExpenseView, monthOf } from '@kala_app/shared';
import { and, asc, between, desc, eq, isNull, or, sql } from 'drizzle-orm';

import { expenseCategories, expenses } from '../db/schema/expenses.js';
import { products, purchases, suppliers } from '../db/schema/stock.js';
import type { Tx } from '../db/withBusiness.js';
import { Expense } from './Expense.js';

// Reciben la transacción de withBusiness: RLS filtra por negocio.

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
            purchase: {
                id: purchases.id,
                productId: purchases.productId,
                quantity: purchases.quantity,
                unit: products.unit,
                supplier: suppliers.name,
                purchasedOn: purchases.purchasedOn,
            },
        })
        .from(expenses)
        .innerJoin(
            expenseCategories,
            and(eq(expenseCategories.businessId, expenses.businessId), eq(expenseCategories.id, expenses.categoryId)),
        )
        .leftJoin(purchases, and(eq(purchases.businessId, expenses.businessId), eq(purchases.id, expenses.purchaseId)))
        .leftJoin(products, and(eq(products.businessId, purchases.businessId), eq(products.id, purchases.productId)))
        .leftJoin(suppliers, and(eq(suppliers.businessId, purchases.businessId), eq(suppliers.id, purchases.supplierId)));

type Row = Awaited<ReturnType<typeof selectViews>>[number];
const toView = ({ purchase, ...expense }: Row) => ({ ...expense, purchase: purchase?.id ? purchase : null }) as ExpenseView;

/** Primero los pendientes, del que vence antes al último; después los pagados, del más nuevo al más viejo. */
export async function listExpenses(tx: Tx, month: string, today: string): Promise<ExpenseView[]> {
    const first = `${month}-01`;
    const last = dueDate(month, 31);
    const isPending = eq(expenses.status, 'pending');
    const rows = await selectViews(tx)
        .where(
            and(
                isNull(expenses.voidedAt),
                or(
                    between(expenses.paidOn, first, last),
                    and(isPending, between(expenses.dueOn, first, last)),
                    // En el mes actual, todo lo que falta pagar: lo que quedó de antes y lo que vence más adelante.
                    month === monthOf(today) ? isPending : undefined,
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
    return rows.map(toView);
}

export async function findExpenseView(tx: Tx, id: string): Promise<ExpenseView | null> {
    const [row] = await selectViews(tx).where(eq(expenses.id, id));
    return row ? toView(row) : null;
}

export async function findExpenseForUpdate(tx: Tx, id: string) {
    const [row] = await tx.select().from(expenses).where(eq(expenses.id, id)).for('update');
    return row ? new Expense(row.id, row) : null;
}

export async function findPurchaseExpenseForUpdate(tx: Tx, purchaseId: string) {
    const [row] = await tx.select().from(expenses).where(eq(expenses.purchaseId, purchaseId)).for('update');
    return new Expense(row!.id, row!);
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
