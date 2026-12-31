import { randomUUID } from 'node:crypto';

import {
    type CreateExpense,
    createExpenseSchema,
    type ExpenseStatus,
    type PayExpense,
    payExpenseSchema,
    type PaymentMethod,
    type UpdateExpense,
    updateExpenseSchema,
} from '@kala_app/shared';

import { ConflictError } from '../ConflictError.js';

export type ExpenseValues = {
    categoryId: string;
    recurringExpenseId: string | null;
    purchaseId: string | null;
    period: string | null;
    description: string;
    amount: number;
    status: ExpenseStatus;
    dueOn: string | null;
    paidOn: string | null;
    method: PaymentMethod | null;
    createdBy: string | null;
    voidedAt: Date | null;
    voidedBy: string | null;
};

/** Un gasto, pagado o por pagar. Pagado ya no se edita: se anula y se carga de nuevo. */
export class Expense {
    /** No valida: es para lo que ya está guardado. Lo nuevo entra por `create`, `edit` y `pay`. */
    constructor(
        readonly id: string,
        readonly values: ExpenseValues,
    ) {}

    static create(input: CreateExpense, createdBy: string, purchaseId: string | null = null) {
        return new Expense(randomUUID(), {
            recurringExpenseId: null,
            purchaseId,
            period: null,
            dueOn: null,
            paidOn: null,
            method: null,
            createdBy,
            voidedAt: null,
            voidedBy: null,
            ...createExpenseSchema.parse(input),
        });
    }

    edit(changes: UpdateExpense) {
        this.assertPending();
        return new Expense(this.id, { ...this.values, ...updateExpenseSchema.parse(changes) });
    }

    pay(payment: PayExpense) {
        this.assertPending();
        const { amount, ...paid } = payExpenseSchema.parse(payment);
        // El de una compra cuesta lo que costó la compra.
        return new Expense(this.id, {
            ...this.values,
            ...paid,
            amount: this.values.purchaseId ? this.values.amount : amount,
            status: 'paid',
        });
    }

    void(voidedBy: string) {
        if (this.values.voidedAt) throw new ConflictError('expense_closed');
        return new Expense(this.id, { ...this.values, voidedAt: new Date(), voidedBy });
    }

    private assertPending() {
        if (this.values.voidedAt || this.values.status !== 'pending') throw new ConflictError('expense_closed');
    }
}
