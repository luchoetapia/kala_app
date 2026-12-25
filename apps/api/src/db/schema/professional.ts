import { sql } from 'drizzle-orm';
import { boolean, check, numeric, pgPolicy, pgTable, primaryKey, text, unique, uuid } from 'drizzle-orm/pg-core';

import { createdAt, kalaApp, ownBusiness } from '../columns.js';
import { businesses, users } from './auth.js';

export const professionals = pgTable(
    'professionals',
    {
        businessId: text('business_id')
            .notNull()
            .references(() => businesses.id, { onDelete: 'cascade' }),
        id: uuid('id').notNull(),
        // null es que atiende pero no entra a la app.
        userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
        name: text('name').notNull(),
        phone: text('phone'),
        color: text('color').notNull(),
        // null es que no cobra comisión.
        commissionPct: numeric('commission_pct', { precision: 5, scale: 2, mode: 'number' }),
        isActive: boolean('is_active').notNull(),
        createdAt,
    },
    (t) => [
        primaryKey({ columns: [t.businessId, t.id] }),
        unique('professionals_business_id_user_id_unique').on(t.businessId, t.userId),
        check('professionals_commission_pct_check', sql`${t.commissionPct} between 0 and 100`),
        pgPolicy('professionals_own_business', { to: kalaApp, using: ownBusiness, withCheck: ownBusiness }),
    ],
);
