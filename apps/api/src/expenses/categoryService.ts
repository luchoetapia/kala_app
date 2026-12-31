import { randomUUID } from 'node:crypto';

import { expenseCategorySchema, type ExpenseCategoryValues, type ExpenseCategoryView } from '@kala_app/shared';
import { z } from 'zod';

import { assertOwner, assertWritable } from '../access/assert.js';
import type { Ctx } from '../business/context.js';
import { ConflictError } from '../ConflictError.js';
import { withBusiness } from '../db/withBusiness.js';
import { findCategoryForUpdate, insertCategory, listCategories, updateCategory } from './categoryRepository.js';

export async function getCategories(ctx: Ctx) {
    assertOwner(ctx);
    return withBusiness(ctx.businessId, listCategories);
}

export async function createCategory(ctx: Ctx, input: ExpenseCategoryValues): Promise<ExpenseCategoryView> {
    assertOwner(ctx);
    assertWritable(ctx);
    const category = { id: randomUUID(), ...expenseCategorySchema.parse(input), isSystem: false };
    await withBusiness(ctx.businessId, (tx) => insertCategory(tx, ctx.businessId, category));
    return category;
}

/** null si el negocio no tiene esa categoría. */
export async function editCategory(ctx: Ctx, id: string, input: Partial<ExpenseCategoryValues>): Promise<ExpenseCategoryView | null> {
    assertOwner(ctx);
    assertWritable(ctx);
    const categoryId = z.uuid().parse(id);
    return withBusiness(ctx.businessId, async (tx) => {
        const current = await findCategoryForUpdate(tx, categoryId);
        if (!current) return null;
        if (current.isSystem) throw new ConflictError('category_protected');
        const values = expenseCategorySchema.parse({ ...current, ...input });
        await updateCategory(tx, categoryId, values);
        return { ...current, ...values };
    });
}
