import { LOSS_REASONS, MOVEMENT_KINDS, PRODUCT_TRACKINGS } from '@kala_app/shared';
import { sql } from 'drizzle-orm';
import {
    boolean,
    check,
    date,
    foreignKey,
    index,
    integer,
    numeric,
    pgPolicy,
    pgTable,
    primaryKey,
    text,
    unique,
    uuid,
} from 'drizzle-orm/pg-core';

import { createdAt, instant, kalaApp, money, ownBusiness } from '../columns.js';
import { works } from './appointments.js';
import { businesses, users } from './auth.js';

const quantity = (name: string) => numeric(name, { precision: 12, scale: 2, mode: 'number' });
// Con más decimales que la plata: un mililitro puede costar centavos.
const unitCost = (name: string) => numeric(name, { precision: 14, scale: 4, mode: 'number' });

export const products = pgTable(
    'products',
    {
        businessId: text('business_id')
            .notNull()
            .references(() => businesses.id, { onDelete: 'cascade' }),
        id: uuid('id').notNull(),
        name: text('name').notNull(),
        tracking: text('tracking', { enum: PRODUCT_TRACKINGS }).notNull(),
        // Solo si se cuenta por cantidad.
        unit: text('unit'),
        // Los dos se guardan para no sumar los movimientos cada vez. Cambian solo junto con un movimiento.
        stock: quantity('stock_actual').notNull(),
        openCount: integer('open_count').notNull(),
        stockMin: quantity('stock_min'),
        lastUnitCost: unitCost('last_unit_cost'),
        isActive: boolean('is_active').notNull(),
        createdAt,
    },
    (t) => [
        primaryKey({ columns: [t.businessId, t.id] }),
        check('products_unit_check', sql`(${t.tracking} = 'container') = (${t.unit} is null)`),
        check('products_open_count_check', sql`${t.tracking} = 'container' or ${t.openCount} = 0`),
        pgPolicy('products_own_business', { to: kalaApp, using: ownBusiness, withCheck: ownBusiness }),
    ],
);

export const suppliers = pgTable(
    'suppliers',
    {
        businessId: text('business_id')
            .notNull()
            .references(() => businesses.id, { onDelete: 'cascade' }),
        id: uuid('id').notNull(),
        name: text('name').notNull(),
        createdAt,
    },
    (t) => [
        primaryKey({ columns: [t.businessId, t.id] }),
        pgPolicy('suppliers_own_business', { to: kalaApp, using: ownBusiness, withCheck: ownBusiness }),
    ],
);

export const purchases = pgTable(
    'purchases',
    {
        businessId: text('business_id')
            .notNull()
            .references(() => businesses.id, { onDelete: 'cascade' }),
        id: uuid('id').notNull(),
        productId: uuid('product_id').notNull(),
        supplierId: uuid('supplier_id'),
        quantity: quantity('quantity').notNull(),
        totalCost: money('total_cost').notNull(),
        // Un día del calendario, sin hora.
        purchasedOn: date('purchased_on', { mode: 'string' }).notNull(),
        source: text('source', { enum: ['panel', 'ai'] }).notNull(),
        createdBy: text('created_by').references(() => users.id, { onDelete: 'set null' }),
        voidedAt: instant('voided_at'),
        voidedBy: text('voided_by').references(() => users.id, { onDelete: 'set null' }),
        createdAt,
    },
    (t) => [
        primaryKey({ columns: [t.businessId, t.id] }),
        foreignKey({
            name: 'purchases_product_fk',
            columns: [t.businessId, t.productId],
            foreignColumns: [products.businessId, products.id],
        }),
        foreignKey({
            name: 'purchases_supplier_fk',
            columns: [t.businessId, t.supplierId],
            foreignColumns: [suppliers.businessId, suppliers.id],
        }),
        index('purchases_business_id_product_id_idx').on(t.businessId, t.productId, t.purchasedOn),
        check('purchases_amounts_check', sql`${t.quantity} > 0 and ${t.totalCost} > 0`),
        pgPolicy('purchases_own_business', { to: kalaApp, using: ownBusiness, withCheck: ownBusiness }),
    ],
);

// Todo cambio de stock. No se borran ni se editan: uno equivocado se revierte con otro.
export const stockMovements = pgTable(
    'stock_movements',
    {
        businessId: text('business_id')
            .notNull()
            .references(() => businesses.id, { onDelete: 'cascade' }),
        id: uuid('id').notNull(),
        productId: uuid('product_id').notNull(),
        kind: text('kind', { enum: MOVEMENT_KINDS }).notNull(),
        // Cambios con signo sobre el stock y los empezados.
        quantity: quantity('quantity').notNull(),
        openQuantity: integer('open_quantity').notNull(),
        unitCost: unitCost('unit_cost'),
        reason: text('reason', { enum: LOSS_REASONS }),
        note: text('note'),
        purchaseId: uuid('purchase_id'),
        // El trabajo en que se usó. Es lo único que se edita: si se reagrupan los servicios, sigue a su trabajo.
        workId: uuid('work_id'),
        // El que revierte.
        reversesId: uuid('reverses_id'),
        occurredOn: date('occurred_on', { mode: 'string' }).notNull(),
        source: text('source', { enum: ['panel', 'ai'] }).notNull(),
        createdBy: text('created_by').references(() => users.id, { onDelete: 'set null' }),
        createdAt,
    },
    (t) => [
        primaryKey({ columns: [t.businessId, t.id] }),
        foreignKey({
            name: 'stock_movements_product_fk',
            columns: [t.businessId, t.productId],
            foreignColumns: [products.businessId, products.id],
        }).onDelete('cascade'),
        foreignKey({
            name: 'stock_movements_purchase_fk',
            columns: [t.businessId, t.purchaseId],
            foreignColumns: [purchases.businessId, purchases.id],
        }),
        foreignKey({
            name: 'stock_movements_work_fk',
            columns: [t.businessId, t.workId],
            foreignColumns: [works.businessId, works.id],
        }),
        foreignKey({
            name: 'stock_movements_reverses_fk',
            columns: [t.businessId, t.reversesId],
            foreignColumns: [t.businessId, t.id],
        }),
        unique('stock_movements_reverses_key').on(t.businessId, t.reversesId),
        index('stock_movements_business_id_work_id_idx').on(t.businessId, t.workId),
        index('stock_movements_business_id_product_id_idx').on(t.businessId, t.productId, t.occurredOn),
        pgPolicy('stock_movements_own_business', { to: kalaApp, using: ownBusiness, withCheck: ownBusiness }),
    ],
);
