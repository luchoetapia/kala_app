import { FIELD_TYPES, type CustomValues, type FieldOption } from '@kala_app/shared';
import { sql } from 'drizzle-orm';
import { boolean, check, index, integer, jsonb, pgPolicy, pgTable, primaryKey, smallint, text, uuid } from 'drizzle-orm/pg-core';

import { createdAt, kalaApp, ownBusiness } from '../columns.js';
import { businesses } from './auth.js';

export const customFields = pgTable(
    'custom_fields',
    {
        businessId: text('business_id')
            .notNull()
            .references(() => businesses.id, { onDelete: 'cascade' }),
        id: uuid('id').notNull(),
        appliesTo: text('applies_to', { enum: ['client', 'work'] }).notNull(),
        label: text('label').notNull(),
        type: text('type', { enum: FIELD_TYPES }).notNull(),
        options: jsonb('options').$type<FieldOption[]>().notNull(),
        unit: text('unit'),
        position: integer('position').notNull(),
        isSensitive: boolean('is_sensitive').notNull(),
        isActive: boolean('is_active').notNull(),
        createdAt,
    },
    (t) => [
        primaryKey({ columns: [t.businessId, t.id] }),
        check('custom_fields_applies_to_check', sql`${t.appliesTo} in ('client', 'work')`),
        pgPolicy('custom_fields_own_business', { to: kalaApp, using: ownBusiness, withCheck: ownBusiness }),
    ],
);

export const clients = pgTable(
    'clients',
    {
        businessId: text('business_id')
            .notNull()
            .references(() => businesses.id, { onDelete: 'cascade' }),
        id: uuid('id').notNull(),
        name: text('name').notNull(),
        // Con código de país, como lo usa WhatsApp. Puede repetirse: madre e hija.
        phone: text('phone'),
        email: text('email'),
        birthDay: smallint('birth_day'),
        birthMonth: smallint('birth_month'),
        notes: text('notes'),
        // Por id de custom_fields. Los de campos desactivados se conservan.
        customValues: jsonb('custom_values').$type<CustomValues>().notNull(),
        acceptsReminders: boolean('accepts_reminders').notNull(),
        isArchived: boolean('is_archived').notNull(),
        createdAt,
    },
    (t) => [
        primaryKey({ columns: [t.businessId, t.id] }),
        index('clients_business_id_created_at_idx').on(t.businessId, t.createdAt),
        check('clients_birthday_check', sql`(${t.birthDay} is null) = (${t.birthMonth} is null)`),
        pgPolicy('clients_own_business', { to: kalaApp, using: ownBusiness, withCheck: ownBusiness }),
    ],
);
