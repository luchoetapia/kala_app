import type { ExpenseCategoryValues, ExpenseCategoryView } from '@kala_app/shared';
import { asc, eq, sql } from 'drizzle-orm';

import { ConflictError } from '../ConflictError.js';
import { expenseCategories } from '../db/schema/expenses.js';
import type { Tx } from '../db/withBusiness.js';

// Reciben la transacción de withBusiness: RLS filtra por negocio.

const { id, name, isActive, isSystem } = expenseCategories;
const view = { id, name, isActive, isSystem };

/** Todas, también las inactivas. */
export function listCategories(tx: Tx): Promise<ExpenseCategoryView[]> {
    return tx.select(view).from(expenseCategories).orderBy(asc(expenseCategories.position), asc(id));
}

export async function findCategoryForUpdate(tx: Tx, categoryId: string): Promise<ExpenseCategoryView | null> {
    const [row] = await tx.select(view).from(expenseCategories).where(eq(id, categoryId)).for('update');
    return row ?? null;
}

export async function insertCategory(tx: Tx, businessId: string, category: ExpenseCategoryView) {
    const position = sql`(select coalesce(max(position), 0) + 1 from expense_categories)`;
    await tx.insert(expenseCategories).values({ businessId, ...category, position });
}

export async function updateCategory(tx: Tx, categoryId: string, values: ExpenseCategoryValues) {
    await tx.update(expenseCategories).set(values).where(eq(id, categoryId));
}

/** Impide que la desactiven hasta terminar. */
export async function assertCategoryAvailable(tx: Tx, categoryId: string) {
    const [row] = await tx.select({ isActive }).from(expenseCategories).where(eq(id, categoryId)).for('share');
    if (!row?.isActive) throw new ConflictError('category_unavailable');
}

/** Insumos: todos los negocios la tienen y no se puede desactivar. */
export async function getSuppliesCategoryId(tx: Tx) {
    const [row] = await tx.select({ id }).from(expenseCategories).where(eq(isSystem, true));
    return row!.id;
}
