import { pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';

import { users } from './auth.js';

export const termsAcceptances = pgTable(
    'terms_acceptances',
    {
        userId: text('user_id')
            .notNull()
            .references(() => users.id, { onDelete: 'cascade' }),
        version: text('version').notNull(),
        acceptedAt: timestamp('accepted_at', { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [primaryKey({ columns: [t.userId, t.version] })],
);
