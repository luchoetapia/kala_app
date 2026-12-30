import type { AddressInfo } from 'node:net';

import { eq, inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';

import { pool } from '../src/db/client.js';
import { appointmentItems, appointments } from '../src/db/schema/appointments.js';
import { businesses, users } from '../src/db/schema/auth.js';
import { clients } from '../src/db/schema/clients.js';
import { professionals, professionalSchedules, timeOff } from '../src/db/schema/professional.js';
import { services } from '../src/db/schema/services.js';
import { withBusiness } from '../src/db/withBusiness.js';

const adminPool = new Pool({ connectionString: inject('testAdminUrl') });
const admin = drizzle(adminPool);

const A = 'appointments-a';
const B = 'appointments-b';
const OWNER = 'appointments-owner';
const BEA_USER = 'appointments-bea';
const [ana, bea, juli, tomas, cut, color] = Array.from({ length: 6 }, () => crypto.randomUUID()) as [
    string, string, string, string, string, string,
];

/** Lunes 4 de enero de 2027, hora de Buenos Aires. */
const at = (time: string, day = '04') => new Date(`2027-01-${day}T${time}:00-03:00`);
const pgError = (code: string) => expect.objectContaining({ cause: expect.objectContaining({ code }) });

const clean = async () => {
    await admin.delete(businesses).where(inArray(businesses.id, [A, B]));
    await admin.delete(users).where(inArray(users.id, [OWNER, BEA_USER]));
};
beforeEach(async () => {
    await clean();
    await admin.insert(users).values(
        [OWNER, BEA_USER].map((id) => ({ id, name: id, email: `${id}@correo.example`, emailVerified: true })),
    );
    await admin.insert(businesses).values([A, B].map((id) => ({ id, name: id, slug: id, createdAt: new Date() })));
    await admin.insert(clients).values(
        [
            { id: juli, name: 'Julieta Sosa', phone: '+5491155550101' },
            { id: tomas, name: 'Tomás Quiroga', phone: null },
        ].map((client) => ({ businessId: A, customValues: {}, acceptsReminders: false, isArchived: false, ...client })),
    );
    await admin.insert(services).values(
        [
            { id: cut, name: 'Corte', durationMinutes: 60, price: 15000 },
            { id: color, name: 'Color', durationMinutes: 120, price: 40000 },
        ].map((service) => ({ businessId: A, isActive: true, isBookableOnline: false, ...service })),
    );
    await admin.insert(professionals).values([
        { businessId: A, id: ana, name: 'Ana Ríos', isActive: true },
        { businessId: A, id: bea, name: 'Beatriz Luna', isActive: true, userId: BEA_USER },
    ]);
});
afterAll(async () => {
    await clean();
    await adminPool.end();
    await pool.end();
});

describe('tablas', () => {
    const appointment = (values: Partial<typeof appointments.$inferInsert> = {}) => ({
        businessId: A,
        id: crypto.randomUUID(),
        clientId: juli,
        startAt: at('09:00'),
        endAt: at('10:00'),
        status: 'pending' as const,
        source: 'panel' as const,
        ...values,
    });
    const insert = (values: Partial<typeof appointments.$inferInsert> = {}) => admin.insert(appointments).values(appointment(values));

    it('un turno no puede apuntar al cliente de otro negocio', async () => {
        await expect(insert({ businessId: B })).rejects.toEqual(pgError('23503'));
    });

    it('sin cliente solo se admite atender ahora', async () => {
        await expect(insert({ clientId: null })).rejects.toEqual(pgError('23514'));
        await insert({ clientId: null, source: 'walk_in' });
    });

    it('la API no puede borrar un turno', async () => {
        await insert();
        await expect(withBusiness(A, (tx) => tx.delete(appointments))).rejects.toEqual(pgError('42501'));
    });

    it('se puede borrar un negocio con turnos', async () => {
        const values = appointment({ createdBy: OWNER });
        await admin.insert(appointments).values(values);
        await admin.insert(appointmentItems).values({
            businessId: A,
            id: crypto.randomUUID(),
            appointmentId: values.id,
            serviceId: cut,
            professionalId: ana,
            startAt: values.startAt,
            endAt: values.endAt,
        });
        await admin.delete(businesses).where(eq(businesses.id, A));
        expect(await admin.select().from(appointmentItems).where(eq(appointmentItems.businessId, A))).toEqual([]);
    });
});
