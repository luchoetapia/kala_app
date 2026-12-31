import { randomUUID } from 'node:crypto';

import { type CreatePurchase, createPurchaseSchema, type ExpenseView } from '@kala_app/shared';
import { z } from 'zod';

import { assertOwner, assertWritable } from '../access/assert.js';
import type { Ctx } from '../business/context.js';
import { getToday } from '../business/getToday.js';
import { ConflictError } from '../ConflictError.js';
import { withBusiness } from '../db/withBusiness.js';
import { getSuppliesCategoryId } from '../expenses/categoryRepository.js';
import { Expense } from '../expenses/Expense.js';
import { findExpenseView, findPurchaseExpenseForUpdate, insertExpense, updateExpense } from '../expenses/expenseRepository.js';
import { moveStock, reverse } from './movementRepository.js';
import { findProductForUpdate } from './productRepository.js';
import {
    findOrCreateSupplier,
    findPurchaseForUpdate,
    getPurchaseMovement,
    insertPurchase,
    listSuppliers,
    markPurchaseVoided,
    refreshLastUnitCost,
} from './purchaseRepository.js';

export async function getSuppliers(ctx: Ctx) {
    assertOwner(ctx);
    return withBusiness(ctx.businessId, listSuppliers);
}

/** Suma el stock y crea su gasto, todo junto. Devuelve el gasto. */
export async function createPurchase(ctx: Ctx, input: CreatePurchase): Promise<ExpenseView> {
    assertOwner(ctx);
    assertWritable(ctx);
    const productId = z.uuid().parse(input.productId);
    const { businessId, userId: createdBy } = ctx;
    return withBusiness(businessId, async (tx) => {
        const product = await findProductForUpdate(tx, productId);
        if (!product?.values.isActive) throw new ConflictError('product_unavailable');
        const { quantity, totalCost, purchasedOn, supplier, payment } = createPurchaseSchema(product.values.tracking).parse(input);
        if (purchasedOn > (await getToday(tx, businessId))) {
            throw new z.ZodError([
                { code: 'custom', path: ['purchasedOn'], message: 'No puede ser un día que todavía no llegó', input: purchasedOn },
            ]);
        }

        const id = randomUUID();
        const supplierId = supplier && (await findOrCreateSupplier(tx, businessId, supplier));
        await insertPurchase(tx, { businessId, id, productId, supplierId, quantity, totalCost, purchasedOn, createdBy });
        const unitCost = totalCost / quantity;
        await moveStock(tx, businessId, product, {
            kind: 'purchase',
            quantity,
            openQuantity: 0,
            unitCost,
            purchaseId: id,
            occurredOn: purchasedOn,
            createdBy,
        });
        await refreshLastUnitCost(tx, productId);

        const values = { categoryId: await getSuppliesCategoryId(tx), description: product.values.name, amount: totalCost };
        const paid = payment.status === 'paid' ? { ...payment, paidOn: purchasedOn } : payment;
        const expense = Expense.create({ ...values, ...paid }, createdBy, id);
        await insertExpense(tx, businessId, expense);
        return (await findExpenseView(tx, expense.id))!;
    });
}

/** Saca lo que sumó al stock y anula su gasto. false si el negocio no tiene esa compra. */
export async function voidPurchase(ctx: Ctx, id: string) {
    assertOwner(ctx);
    assertWritable(ctx);
    const purchaseId = z.uuid().parse(id);
    const { businessId, userId } = ctx;
    return withBusiness(businessId, async (tx) => {
        const purchase = await findPurchaseForUpdate(tx, purchaseId);
        if (!purchase) return false;
        if (purchase.voidedAt) throw new ConflictError('purchase_closed');
        await markPurchaseVoided(tx, purchaseId, userId);

        const product = (await findProductForUpdate(tx, purchase.productId))!;
        const movement = await getPurchaseMovement(tx, purchaseId);
        await moveStock(tx, businessId, product, {
            ...reverse(movement),
            kind: 'purchase',
            unitCost: movement.unitCost,
            purchaseId,
            reversesId: movement.id,
            occurredOn: await getToday(tx, businessId),
            createdBy: userId,
        });
        await refreshLastUnitCost(tx, product.id);

        const expense = await findPurchaseExpenseForUpdate(tx, purchaseId);
        await updateExpense(tx, expense.void(userId));
        return true;
    });
}
