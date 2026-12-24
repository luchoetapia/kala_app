import { sql } from 'drizzle-orm';
import { boolean, check, integer, pgPolicy, pgTable, primaryKey, text, uuid } from 'drizzle-orm/pg-core';

import { createdAt, kalaApp, money, ownBusiness } from '../columns.js';
import { businesses } from './auth.js';

export const services = pgTable(
    'services',
    {
        businessId: text('business_id')
            .notNull()
            .references(() => businesses.id, { onDelete: 'cascade' }),
        id: uuid('id').notNull(),
        name: text('name').notNull(),
        description: text('description'),
        category: text('category'),
        durationMinutes: integer('duration_minutes').notNull(),
        // null es "a presupuestar".
        price: money('price'),
        isActive: boolean('is_active').notNull(),
        isBookableOnline: boolean('is_bookable_online').notNull(),
        createdAt,
    },
    (t) => [
        // Lleva el negocio para que un turno no pueda apuntar al servicio de otro: RLS no se aplica al validar claves foráneas.
        primaryKey({ columns: [t.businessId, t.id] }),
        check('services_duration_minutes_check', sql`${t.durationMinutes} > 0`),
        check('services_price_check', sql`${t.price} >= 0`),
        pgPolicy('services_own_business', { to: kalaApp, using: ownBusiness, withCheck: ownBusiness }),
    ],
);
