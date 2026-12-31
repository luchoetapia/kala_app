import { EXPENSE_STATUSES, PAYMENT_METHODS } from '@kala_app/shared';
import { sql } from 'drizzle-orm';
import {
    boolean,
    check,
    date,
    foreignKey,
    index,
    integer,
    pgPolicy,
    pgTable,
    primaryKey,
    smallint,
    text,
    unique,
    uuid,
} from 'drizzle-orm/pg-core';

import { createdAt, instant, kalaApp, money, ownBusiness } from '../columns.js';
import { businesses, users } from './auth.js';
import { purchases } from './stock.js';

export const expenseCategories = pgTable(
    'expense_categories',
    {
        businessId: text('business_id')
            .notNull()
            .references(() => businesses.id, { onDelete: 'cascade' }),
        id: uuid('id').notNull(),
        name: text('name').notNull(),
        position: integer('position').notNull(),
        // La de insumos, donde van las compras: no se edita ni se desactiva.
        isSystem: boolean('is_system').notNull(),
        isActive: boolean('is_active').notNull(),
        createdAt,
    },
    (t) => [
        primaryKey({ columns: [t.businessId, t.id] }),
        pgPolicy('expense_categories_own_business', { to: kalaApp, using: ownBusiness, withCheck: ownBusiness }),
    ],
);

// Lo que se paga todos los meses. Cada mes crea un gasto pendiente.
export const recurringExpenses = pgTable(
    'recurring_expenses',
    {
        businessId: text('business_id')
            .notNull()
            .references(() => businesses.id, { onDelete: 'cascade' }),
        id: uuid('id').notNull(),
        categoryId: uuid('category_id').notNull(),
        description: text('description').notNull(),
        estimatedAmount: money('estimated_amount').notNull(),
        dayOfMonth: smallint('day_of_month').notNull(),
        isActive: boolean('is_active').notNull(),
        // El primer mes que todavía no tiene su gasto, como 2027-01.
        nextMonth: text('next_month').notNull(),
        createdAt,
    },
    (t) => [
        primaryKey({ columns: [t.businessId, t.id] }),
        foreignKey({
            name: 'recurring_expenses_category_fk',
            columns: [t.businessId, t.categoryId],
            foreignColumns: [expenseCategories.businessId, expenseCategories.id],
        }),
        check('recurring_expenses_amount_check', sql`${t.estimatedAmount} > 0`),
        check('recurring_expenses_day_check', sql`${t.dayOfMonth} between 1 and 31`),
        pgPolicy('recurring_expenses_own_business', { to: kalaApp, using: ownBusiness, withCheck: ownBusiness }),
    ],
);

export const expenses = pgTable(
    'expenses',
    {
        businessId: text('business_id')
            .notNull()
            .references(() => businesses.id, { onDelete: 'cascade' }),
        id: uuid('id').notNull(),
        categoryId: uuid('category_id').notNull(),
        recurringExpenseId: uuid('recurring_expense_id'),
        // La compra de insumos que lo creó: se anulan juntos.
        purchaseId: uuid('purchase_id'),
        // El mes por el que lo creó un gasto fijo.
        period: text('period'),
        description: text('description').notNull(),
        amount: money('amount').notNull(),
        status: text('status', { enum: EXPENSE_STATUSES }).notNull(),
        // Días del calendario, sin hora.
        dueOn: date('due_on', { mode: 'string' }),
        paidOn: date('paid_on', { mode: 'string' }),
        method: text('method', { enum: PAYMENT_METHODS }),
        source: text('source', { enum: ['panel', 'ai'] }).notNull(),
        createdBy: text('created_by').references(() => users.id, { onDelete: 'set null' }),
        // La plata no se borra: se anula.
        voidedAt: instant('voided_at'),
        voidedBy: text('voided_by').references(() => users.id, { onDelete: 'set null' }),
        createdAt,
    },
    (t) => [
        primaryKey({ columns: [t.businessId, t.id] }),
        foreignKey({
            name: 'expenses_category_fk',
            columns: [t.businessId, t.categoryId],
            foreignColumns: [expenseCategories.businessId, expenseCategories.id],
        }),
        foreignKey({
            name: 'expenses_recurring_expense_fk',
            columns: [t.businessId, t.recurringExpenseId],
            foreignColumns: [recurringExpenses.businessId, recurringExpenses.id],
        }),
        foreignKey({
            name: 'expenses_purchase_fk',
            columns: [t.businessId, t.purchaseId],
            foreignColumns: [purchases.businessId, purchases.id],
        }),
        unique('expenses_purchase_key').on(t.businessId, t.purchaseId),
        unique('expenses_recurring_expense_period_key').on(t.businessId, t.recurringExpenseId, t.period),
        index('expenses_business_id_paid_on_idx').on(t.businessId, t.paidOn),
        index('expenses_business_id_due_on_idx').on(t.businessId, t.dueOn),
        check('expenses_amount_check', sql`${t.amount} > 0`),
        check(
            'expenses_status_check',
            sql`(${t.status} = 'pending' and ${t.dueOn} is not null and ${t.paidOn} is null and ${t.method} is null) or (${t.status} = 'paid' and ${t.paidOn} is not null and ${t.method} is not null)`,
        ),
        pgPolicy('expenses_own_business', { to: kalaApp, using: ownBusiness, withCheck: ownBusiness }),
    ],
);
