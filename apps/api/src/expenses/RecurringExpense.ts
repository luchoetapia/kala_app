import { randomUUID } from 'node:crypto';

import { dueDate, monthOf, nextMonth, recurringExpenseSchema, type RecurringExpenseValues } from '@kala_app/shared';

import { Expense } from './Expense.js';

/** Lo que se paga todos los meses. No se borra: se desactiva, porque sus gastos lo siguen usando. */
export class RecurringExpense {
    /** No valida: es para lo que ya está guardado. Lo nuevo entra por `create` y `edit`. */
    constructor(
        readonly id: string,
        readonly values: RecurringExpenseValues,
        /** El primer mes que todavía no tiene su gasto. */
        readonly nextMonth: string,
    ) {}

    static create(input: RecurringExpenseValues, today: string) {
        // Empieza este mes aunque su día ya haya pasado, para que se vea apenas se carga.
        return new RecurringExpense(randomUUID(), recurringExpenseSchema.parse(input), monthOf(today));
    }

    /** Vale para los próximos: los que ya están creados no cambian. */
    edit(changes: Partial<RecurringExpenseValues>, today: string) {
        const values = recurringExpenseSchema.parse({ ...this.values, ...changes });
        // Al reactivarlo no se crean los meses en que estuvo inactivo.
        const restart = values.isActive && !this.values.isActive ? monthOf(today) : this.nextMonth;
        return new RecurringExpense(this.id, values, restart > this.nextMonth ? restart : this.nextMonth);
    }

    /** Los gastos que faltan crear hasta ese mes, y cómo queda después. */
    createUntil(month: string) {
        const created: Expense[] = [];
        let next = this.nextMonth;
        for (; next <= month; next = nextMonth(next)) {
            created.push(
                new Expense(randomUUID(), {
                    categoryId: this.values.categoryId,
                    recurringExpenseId: this.id,
                    purchaseId: null,
                    period: next,
                    description: this.values.description,
                    amount: this.values.estimatedAmount,
                    status: 'pending',
                    dueOn: dueDate(next, this.values.dayOfMonth),
                    paidOn: null,
                    method: null,
                    createdBy: null,
                    voidedAt: null,
                    voidedBy: null,
                }),
            );
        }
        return { created, updated: new RecurringExpense(this.id, this.values, next) };
    }
}
