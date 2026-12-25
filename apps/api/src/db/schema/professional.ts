import { sql } from 'drizzle-orm';
import {
    boolean,
    check,
    foreignKey,
    index,
    numeric,
    pgPolicy,
    pgTable,
    primaryKey,
    smallint,
    text,
    unique,
    uuid,
} from 'drizzle-orm/pg-core';

import { createdAt, instant, kalaApp, localTime, ownBusiness } from '../columns.js';
import { businesses, invitations, users } from './auth.js';

export const professionals = pgTable(
    'professionals',
    {
        businessId: text('business_id')
            .notNull()
            .references(() => businesses.id, { onDelete: 'cascade' }),
        id: uuid('id').notNull(),
        // null es que atiende pero no entra a la app.
        userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
        // La que se le mandó; al aceptarla se completa userId.
        invitationId: text('invitation_id').references(() => invitations.id, { onDelete: 'set null' }),
        name: text('name').notNull(),
        phone: text('phone'),
        // Ruta en el storage, no la URL.
        photoPath: text('photo_path'),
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

// Una fila por franja: un día con horario cortado tiene dos, y un día sin filas no se trabaja.
export const professionalSchedules = pgTable(
    'professional_schedules',
    {
        businessId: text('business_id')
            .notNull()
            .references(() => businesses.id, { onDelete: 'cascade' }),
        id: uuid('id').defaultRandom().notNull(),
        professionalId: uuid('professional_id').notNull(),
        // 1 es lunes y 7 es domingo.
        weekday: smallint('weekday').notNull(),
        startTime: localTime('start_time').notNull(),
        endTime: localTime('end_time').notNull(),
        createdAt,
    },
    (t) => [
        primaryKey({ columns: [t.businessId, t.id] }),
        foreignKey({
            name: 'professional_schedules_professional_fk',
            columns: [t.businessId, t.professionalId],
            foreignColumns: [professionals.businessId, professionals.id],
        }).onDelete('cascade'),
        index('professional_schedules_business_id_professional_id_idx').on(t.businessId, t.professionalId),
        check('professional_schedules_weekday_check', sql`${t.weekday} between 1 and 7`),
        check('professional_schedules_time_check', sql`${t.endTime} > ${t.startTime}`),
        pgPolicy('professional_schedules_own_business', { to: kalaApp, using: ownBusiness, withCheck: ownBusiness }),
    ],
);

export const timeOff = pgTable(
    'time_off',
    {
        businessId: text('business_id')
            .notNull()
            .references(() => businesses.id, { onDelete: 'cascade' }),
        id: uuid('id').notNull(),
        // null cierra todo el negocio.
        professionalId: uuid('professional_id'),
        startAt: instant('start_at').notNull(),
        // Ese instante ya está libre: unas vacaciones hasta el 20 terminan el 21 a las 00:00.
        endAt: instant('end_at').notNull(),
        reason: text('reason'),
        createdAt,
    },
    (t) => [
        primaryKey({ columns: [t.businessId, t.id] }),
        foreignKey({
            name: 'time_off_professional_fk',
            columns: [t.businessId, t.professionalId],
            foreignColumns: [professionals.businessId, professionals.id],
        }).onDelete('cascade'),
        index('time_off_business_id_start_at_idx').on(t.businessId, t.startAt),
        check('time_off_dates_check', sql`${t.endAt} > ${t.startAt}`),
        pgPolicy('time_off_own_business', { to: kalaApp, using: ownBusiness, withCheck: ownBusiness }),
    ],
);
