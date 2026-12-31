import { z } from 'zod';

export const PAYMENT_METHODS = ['cash', 'transfer', 'mercado_pago', 'debit', 'credit', 'other'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const EXPENSE_STATUSES = ['pending', 'paid'] as const;
export type ExpenseStatus = (typeof EXPENSE_STATUSES)[number];

/** Un mes del calendario, como 2027-01. */
export const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

export const monthOf = (date: string) => date.slice(0, 7);

/** El día en que vence ese mes; si es más corto, el último. */
export function dueDate(month: string, day: number) {
    const [year, number] = month.split('-').map(Number);
    const lastDay = new Date(Date.UTC(year!, number!, 0)).getUTCDate();
    return `${month}-${`${Math.min(day, lastDay)}`.padStart(2, '0')}`;
}

export function nextMonth(month: string) {
    const [year, number] = month.split('-').map(Number);
    return new Date(Date.UTC(year!, number!, 1)).toISOString().slice(0, 7);
}

export const amountSchema = z.number().positive().multipleOf(0.01).max(9_999_999_999);
const descriptionSchema = z.string().trim().min(1).max(120);

export const expenseCategorySchema = z.object({ name: z.string().trim().min(1).max(60), isActive: z.boolean() });
export type ExpenseCategoryValues = z.infer<typeof expenseCategorySchema>;
/** `isSystem` es Insumos: la usan las compras, así que no se edita. */
export type ExpenseCategoryView = ExpenseCategoryValues & { id: string; isSystem: boolean };

/** Lo que hace falta para pagarlo: el monto real puede ser otro que el estimado. */
export const payExpenseSchema = z.object({ amount: amountSchema, method: z.enum(PAYMENT_METHODS), paidOn: z.iso.date() });
export type PayExpense = z.infer<typeof payExpenseSchema>;

const expenseSchema = z.object({ categoryId: z.uuid(), description: descriptionSchema, amount: amountSchema });

export const createExpenseSchema = z.discriminatedUnion('status', [
    expenseSchema.extend({ status: z.literal('pending'), dueOn: z.iso.date() }),
    expenseSchema.extend({ status: z.literal('paid'), ...payExpenseSchema.shape }),
]);
export type CreateExpense = z.infer<typeof createExpenseSchema>;

/** Solo de uno pendiente. */
export const updateExpenseSchema = expenseSchema.extend({ dueOn: z.iso.date() }).partial();
export type UpdateExpense = z.infer<typeof updateExpenseSchema>;

export type ExpenseView = {
    id: string;
    category: { id: string; name: string };
    description: string;
    amount: number;
    status: ExpenseStatus;
    /** Los días van como 2027-01-05, sin hora. */
    dueOn: string | null;
    paidOn: string | null;
    method: PaymentMethod | null;
    /** Salió de un gasto fijo: el monto se confirma al pagarlo. */
    isEstimated: boolean;
    /** La compra de insumos que lo creó. `unit` es null si es por envase. */
    purchase: {
        id: string;
        productId: string;
        quantity: number;
        unit: string | null;
        supplier: string | null;
        purchasedOn: string;
    } | null;
};

export const recurringExpenseSchema = z.object({
    categoryId: z.uuid(),
    description: descriptionSchema,
    estimatedAmount: amountSchema,
    /** En un mes más corto vence el último día. */
    dayOfMonth: z.int().min(1).max(31),
    isActive: z.boolean(),
});
export type RecurringExpenseValues = z.infer<typeof recurringExpenseSchema>;
export type RecurringExpenseView = RecurringExpenseValues & { id: string; category: { id: string; name: string } };

/** Lo que va a haber que pagar un mes que todavía no llegó. Son solo para ver: el `id` es el del gasto fijo. */
export function upcomingExpenses(recurring: RecurringExpenseView[], month: string): ExpenseView[] {
    return recurring
        .filter(({ isActive }) => isActive)
        .map(({ id, category, description, estimatedAmount, dayOfMonth }) => ({
            id,
            category,
            description,
            amount: estimatedAmount,
            status: 'pending' as const,
            dueOn: dueDate(month, dayOfMonth),
            paidOn: null,
            method: null,
            isEstimated: true,
            purchase: null,
        }))
        .sort((a, b) => a.dueOn.localeCompare(b.dueOn));
}
