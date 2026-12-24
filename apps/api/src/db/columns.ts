import { sql } from 'drizzle-orm';
import { numeric, pgRole, timestamp } from 'drizzle-orm/pg-core';

export const kalaApp = pgRole('kala_app').existing();
export const ownBusiness = sql`business_id = current_setting('app.business_id', true)`;

export const instant = (name: string) => timestamp(name, { withTimezone: true });
export const money = (name: string) => numeric(name, { precision: 12, scale: 2, mode: 'number' });

export const createdAt = instant('created_at').defaultNow().notNull();
