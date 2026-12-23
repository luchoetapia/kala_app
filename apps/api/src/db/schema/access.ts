import { sql } from 'drizzle-orm';
import {
    boolean,
    check,
    index,
    integer,
    jsonb,
    numeric,
    pgPolicy,
    pgRole,
    pgTable,
    text,
    timestamp,
    unique,
    uuid,
} from 'drizzle-orm/pg-core';

import { businesses } from './auth.js';

const kalaApp = pgRole('kala_app').existing();
const ownBusiness = sql`business_id = current_setting('app.business_id', true)`;

const instant = (name: string) => timestamp(name, { withTimezone: true });
const money = (name: string) => numeric(name, { precision: 12, scale: 2, mode: 'number' });

const createdAt = instant('created_at').defaultNow().notNull();
const updatedAt = instant('updated_at')
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull();

export const catalogItems = pgTable(
    'catalog_items',
    {
        key: text('key').primaryKey(),
        type: text('type', { enum: ['plan', 'addon'] }).notNull(),
        name: text('name').notNull(),
        features: text('features').array().notNull(),
        limits: jsonb('limits').$type<Record<string, number>>().notNull(),
        // Fuera de venta no se puede contratar, pero quien ya lo tiene lo conserva.
        forSale: boolean('for_sale').default(true).notNull(),
        createdAt,
        updatedAt,
    },
    (t) => [check('catalog_items_type_check', sql`${t.type} in ('plan', 'addon')`)],
);

export const catalogPrices = pgTable(
    'catalog_prices',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        itemKey: text('item_key')
            .notNull()
            .references(() => catalogItems.key),
        amount: money('amount').notNull(),
        validFrom: instant('valid_from').notNull(),
    },
    (t) => [
        unique('catalog_prices_item_key_valid_from_unique').on(t.itemKey, t.validFrom),
        check('catalog_prices_amount_check', sql`${t.amount} >= 0`),
    ],
);

export const subscriptions = pgTable(
    'subscriptions',
    {
        businessId: text('business_id')
            .primaryKey()
            .references(() => businesses.id, { onDelete: 'cascade' }),
        planKey: text('plan_key')
            .notNull()
            .references(() => catalogItems.key),
        // Precio pactado al contratar: un aumento del catálogo no lo modifica.
        agreedPrice: money('agreed_price'),
        // Pasada esta fecha el negocio queda en solo lectura; null es sin vencimiento.
        fullAccessUntil: instant('full_access_until'),
        createdAt,
        updatedAt,
    },
    (t) => [
        check('subscriptions_agreed_price_check', sql`${t.agreedPrice} >= 0`),
        pgPolicy('subscriptions_own_business', { to: kalaApp, using: ownBusiness, withCheck: ownBusiness }),
    ],
);

export const businessAddons = pgTable(
    'business_addons',
    {
        id: uuid('id').defaultRandom().primaryKey(),
        businessId: text('business_id')
            .notNull()
            .references(() => businesses.id, { onDelete: 'cascade' }),
        addonKey: text('addon_key')
            .notNull()
            .references(() => catalogItems.key),
        quantity: integer('quantity').default(1).notNull(),
        agreedPrice: money('agreed_price'),
        startsAt: instant('starts_at').defaultNow().notNull(),
        endsAt: instant('ends_at'),
    },
    (t) => [
        index('business_addons_business_id_ends_at_idx').on(t.businessId, t.endsAt),
        check('business_addons_quantity_check', sql`${t.quantity} > 0`),
        check('business_addons_agreed_price_check', sql`${t.agreedPrice} >= 0`),
        pgPolicy('business_addons_own_business', { to: kalaApp, using: ownBusiness, withCheck: ownBusiness }),
    ],
);
