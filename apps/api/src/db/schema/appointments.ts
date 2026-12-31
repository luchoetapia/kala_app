import { APPOINTMENT_SOURCES, APPOINTMENT_STATUSES, PHOTO_KINDS } from '@kala_app/shared';
import { sql } from 'drizzle-orm';
import { check, foreignKey, index, numeric, pgPolicy, pgTable, primaryKey, smallint, text, uuid } from 'drizzle-orm/pg-core';

import { createdAt, instant, kalaApp, money, ownBusiness } from '../columns.js';
import { businesses, users } from './auth.js';
import { clients } from './clients.js';
import { professionals } from './professional.js';
import { services } from './services.js';

export const appointments = pgTable(
    'appointments',
    {
        businessId: text('business_id')
            .notNull()
            .references(() => businesses.id, { onDelete: 'cascade' }),
        id: uuid('id').notNull(),
        clientId: uuid('client_id'),
        // El inicio y el fin salen de sus servicios: se guardan para consultar la agenda rápido.
        startAt: instant('start_at').notNull(),
        endAt: instant('end_at').notNull(),
        status: text('status', { enum: APPOINTMENT_STATUSES }).notNull(),
        source: text('source', { enum: APPOINTMENT_SOURCES }).notNull(),
        notes: text('notes'),
        createdBy: text('created_by').references(() => users.id, { onDelete: 'set null' }),
        createdAt,
    },
    (t) => [
        primaryKey({ columns: [t.businessId, t.id] }),
        foreignKey({
            name: 'appointments_client_fk',
            columns: [t.businessId, t.clientId],
            foreignColumns: [clients.businessId, clients.id],
        }),
        index('appointments_business_id_start_at_idx').on(t.businessId, t.startAt),
        index('appointments_business_id_client_id_idx').on(t.businessId, t.clientId),
        check('appointments_dates_check', sql`${t.endAt} > ${t.startAt}`),
        check('appointments_status_check', sql`${t.status} in ('pending', 'confirmed', 'completed', 'cancelled', 'absent')`),
        check('appointments_source_check', sql`${t.source} in ('panel', 'online', 'ai', 'walk_in', 'past')`),
        // Quien se atiende sin turno previo puede quedar sin registrar, y de un trabajo viejo puede no saberse de quién era.
        check('appointments_client_check', sql`${t.clientId} is not null or ${t.source} in ('walk_in', 'past')`),
        pgPolicy('appointments_own_business', { to: kalaApp, using: ownBusiness, withCheck: ownBusiness }),
    ],
);

// Las notas y fotos de uno o varios servicios de un turno. Nace al completarlo.
export const works = pgTable(
    'works',
    {
        businessId: text('business_id')
            .notNull()
            .references(() => businesses.id, { onDelete: 'cascade' }),
        id: uuid('id').notNull(),
        appointmentId: uuid('appointment_id').notNull(),
        notes: text('notes'),
        createdAt,
    },
    (t) => [
        primaryKey({ columns: [t.businessId, t.id] }),
        foreignKey({
            name: 'works_appointment_fk',
            columns: [t.businessId, t.appointmentId],
            foreignColumns: [appointments.businessId, appointments.id],
        }).onDelete('cascade'),
        index('works_business_id_appointment_id_idx').on(t.businessId, t.appointmentId),
        pgPolicy('works_own_business', { to: kalaApp, using: ownBusiness, withCheck: ownBusiness }),
    ],
);

export const workPhotos = pgTable(
    'work_photos',
    {
        businessId: text('business_id')
            .notNull()
            .references(() => businesses.id, { onDelete: 'cascade' }),
        id: uuid('id').notNull(),
        workId: uuid('work_id').notNull(),
        // Ruta en el bucket privado, no la URL.
        path: text('path').notNull(),
        kind: text('kind', { enum: PHOTO_KINDS }).notNull(),
        position: smallint('position').notNull(),
        createdAt,
    },
    (t) => [
        primaryKey({ columns: [t.businessId, t.id] }),
        foreignKey({
            name: 'work_photos_work_fk',
            columns: [t.businessId, t.workId],
            foreignColumns: [works.businessId, works.id],
        }).onDelete('cascade'),
        index('work_photos_business_id_work_id_idx').on(t.businessId, t.workId),
        check('work_photos_kind_check', sql`${t.kind} in ('before', 'after', 'other')`),
        pgPolicy('work_photos_own_business', { to: kalaApp, using: ownBusiness, withCheck: ownBusiness }),
    ],
);

export const appointmentItems = pgTable(
    'appointment_items',
    {
        businessId: text('business_id')
            .notNull()
            .references(() => businesses.id, { onDelete: 'cascade' }),
        id: uuid('id').notNull(),
        appointmentId: uuid('appointment_id').notNull(),
        serviceId: uuid('service_id').notNull(),
        professionalId: uuid('professional_id').notNull(),
        startAt: instant('start_at').notNull(),
        endAt: instant('end_at').notNull(),
        // Se copia al agendar: un cambio en la lista no altera turnos ya cargados. null es "a presupuestar".
        price: money('price'),
        workId: uuid('work_id'),
        // Se copian al completar: cambiar el porcentaje no altera lo ya hecho.
        commissionPct: numeric('commission_pct', { precision: 5, scale: 2, mode: 'number' }),
        commissionAmount: money('commission_amount'),
        createdAt,
    },
    (t) => [
        primaryKey({ columns: [t.businessId, t.id] }),
        foreignKey({
            name: 'appointment_items_appointment_fk',
            columns: [t.businessId, t.appointmentId],
            foreignColumns: [appointments.businessId, appointments.id],
        }).onDelete('cascade'),
        foreignKey({
            name: 'appointment_items_service_fk',
            columns: [t.businessId, t.serviceId],
            foreignColumns: [services.businessId, services.id],
        }),
        foreignKey({
            name: 'appointment_items_professional_fk',
            columns: [t.businessId, t.professionalId],
            foreignColumns: [professionals.businessId, professionals.id],
        }),
        foreignKey({
            name: 'appointment_items_work_fk',
            columns: [t.businessId, t.workId],
            foreignColumns: [works.businessId, works.id],
        }),
        index('appointment_items_business_id_professional_id_start_at_idx').on(t.businessId, t.professionalId, t.startAt),
        index('appointment_items_business_id_appointment_id_idx').on(t.businessId, t.appointmentId),
        index('appointment_items_business_id_work_id_idx').on(t.businessId, t.workId),
        check('appointment_items_dates_check', sql`${t.endAt} > ${t.startAt}`),
        check('appointment_items_price_check', sql`${t.price} >= 0`),
        check('appointment_items_commission_check', sql`${t.commissionPct} between 0 and 100 and ${t.commissionAmount} >= 0`),
        pgPolicy('appointment_items_own_business', { to: kalaApp, using: ownBusiness, withCheck: ownBusiness }),
    ],
);
