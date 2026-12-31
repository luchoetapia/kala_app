import type { AddressInfo } from 'node:net';

import { eq, inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, beforeEach, describe, expect, inject, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import type { Ctx } from '../src/business/context.js';
import { pool } from '../src/db/client.js';
import { appointmentItems, appointments, workPhotos, works as worksTable } from '../src/db/schema/appointments.js';
import { businesses, users } from '../src/db/schema/auth.js';
import { clients } from '../src/db/schema/clients.js';
import { professionals, professionalSchedules, timeOff } from '../src/db/schema/professional.js';
import { services } from '../src/db/schema/services.js';
import { withBusiness } from '../src/db/withBusiness.js';
import { appointmentsRouter } from '../src/routes/appointments.js';
import { clientsRouter } from '../src/routes/clients.js';
import { removeImage, uploadImage } from '../src/storage/storage.js';
import { requestAs } from './requestAs.js';

vi.mock('../src/storage/storage.js', () => ({
    uploadImage: vi.fn(async (folder: string) => `${folder}/${crypto.randomUUID()}.png`),
    removeImage: vi.fn(),
    publicUrl: (path: string | null) => path,
    signedUrls: async (paths: string[]) => new Map(paths.map((path) => [path, `https://firmada/${path}`])),
}));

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
const beatriz = { role: 'professional', userId: BEA_USER } as const;
const NOT_FOUND = { status: 404, body: { code: 'not_found' } };
const forbidden = (code: string) => ({ status: 403, body: { code } });
const conflict = (code: string) => ({ status: 409, body: { code } });

const request = (method: string, path = '/', body?: object | Buffer, ctx: Partial<Ctx> = {}) =>
    requestAs({ businessId: A, userId: OWNER, ...ctx }, appointmentsRouter, method, path, body);
const item = (professionalId = ana, values: object = {}) => ({ serviceId: cut, professionalId, ...values });
const post = (values: object = {}, ctx: Partial<Ctx> = {}) =>
    request('POST', '/', { clientId: juli, startAt: at('09:00'), items: [item()], ...values }, ctx);
async function create(values: object = {}, ctx: Partial<Ctx> = {}) {
    const res = await post(values, ctx);
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body;
}
const list = (from: Date, to: Date, ctx: Partial<Ctx> = {}, extra = '') =>
    request('GET', `/?from=${from.toISOString()}&to=${to.toISOString()}${extra}`, undefined, ctx);
const day = (ctx: Partial<Ctx> = {}, extra = '') => list(at('00:00'), at('00:00', '05'), ctx, extra);
const team = async (ctx: Partial<Ctx> = {}) =>
    (await request('GET', `/team?from=${at('00:00').toISOString()}&to=${at('00:00', '05').toISOString()}`, undefined, ctx)).body;
const works = (professionalId: string, startTime: string, endTime: string) =>
    admin.insert(professionalSchedules).values({ businessId: A, professionalId, weekday: 1, startTime, endTime });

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
        const workId = crypto.randomUUID();
        await admin.insert(worksTable).values({ businessId: A, id: workId, appointmentId: values.id });
        await admin.insert(workPhotos).values({ businessId: A, id: crypto.randomUUID(), workId, path: 'x', kind: 'other', position: 0 });
        await admin.update(appointmentItems).set({ workId }).where(eq(appointmentItems.appointmentId, values.id));
        await admin.delete(businesses).where(eq(businesses.id, A));
        expect(await admin.select().from(appointmentItems).where(eq(appointmentItems.businessId, A))).toEqual([]);
    });
});

describe('alta', () => {
    it('copia precio y duración del servicio', async () => {
        const created = await create({ notes: ' Quiere un tono frío ' });
        expect(created).toEqual({
            id: created.id,
            status: 'pending',
            source: 'panel',
            startAt: at('09:00').toISOString(),
            endAt: at('10:00').toISOString(),
            notes: 'Quiere un tono frío',
            createdAt: expect.any(String),
            createdByName: OWNER,
            client: { id: juli, name: 'Julieta Sosa', phone: '+5491155550101' },
            items: [
                {
                    id: created.items[0].id,
                    serviceId: cut,
                    serviceName: 'Corte',
                    professionalId: ana,
                    professionalName: 'Ana Ríos',
                    startAt: at('09:00').toISOString(),
                    endAt: at('10:00').toISOString(),
                    price: 15000,
                },
            ],
        });
        await admin.update(services).set({ price: 99999, durationMinutes: 5 }).where(eq(services.id, cut));
        expect(await request('GET', `/${created.id}`)).toEqual({ status: 200, body: { ...created, works: [] } });
        const [saved] = await admin.select().from(appointments).where(eq(appointments.id, created.id));
        expect(saved!.createdBy).toBe(OWNER);
    });

    it('respeta el precio y la duración que llegan', async () => {
        const created = await create({ items: [item(ana, { price: null, durationMinutes: 90 })] });
        expect(created.endAt).toBe(at('10:30').toISOString());
        expect(created.items[0].price).toBeNull();
        expect((await create({ startAt: at('12:00'), items: [item(ana, { price: 0 })] })).items[0].price).toBe(0);
    });

    it('los servicios van uno detrás del otro', async () => {
        const created = await create({ items: [item(ana, { serviceId: color }), item(bea)] });
        expect(created.items.map((i: { startAt: string; endAt: string }) => [i.startAt, i.endAt])).toEqual([
            [at('09:00').toISOString(), at('11:00').toISOString()],
            [at('11:00').toISOString(), at('12:00').toISOString()],
        ]);
        expect(created.endAt).toBe(at('12:00').toISOString());
    });

    it('nace confirmado si se pide', async () => {
        expect((await create({ status: 'confirmed' })).status).toBe('confirmed');
    });

    it.each([
        ['sin servicios', { items: [] }],
        ['sin cliente', { clientId: null }],
        ['hora inválida', { startAt: '09:00' }],
        ['estado que no es de alta', { status: 'completed' }],
        ['duración cero', { items: [item(ana, { durationMinutes: 0 })] }],
        ['un servicio con id', { items: [item(ana, { id: crypto.randomUUID() })] }],
    ])('rechaza: %s', async (_, values) => {
        expect(await post(values)).toMatchObject({ status: 400, body: { code: 'bad_request' } });
    });

    it('rechaza lo que no está disponible', async () => {
        await admin.update(clients).set({ isArchived: true }).where(eq(clients.id, tomas));
        expect(await post({ clientId: tomas })).toEqual(conflict('client_unavailable'));
        expect(await post({ clientId: crypto.randomUUID() })).toEqual(conflict('client_unavailable'));
        // El cliente existe, pero es de otro negocio.
        expect(await post({}, { businessId: B })).toEqual(conflict('client_unavailable'));
        await admin.update(services).set({ isActive: false }).where(eq(services.id, color));
        expect(await post({ items: [item(ana, { serviceId: color })] })).toEqual(conflict('service_unavailable'));
        await admin.update(professionals).set({ isActive: false }).where(eq(professionals.id, bea));
        expect(await post({ items: [item(bea)] })).toEqual(conflict('professional_unavailable'));
        expect((await day()).body).toEqual([]);
    });
});

describe('choques con la agenda', () => {
    it('avisa si se pisa y lo acepta con confirm', async () => {
        await create();
        const second = { clientId: tomas, startAt: at('09:30') };
        expect(await post(second)).toEqual({
            status: 409,
            body: {
                code: 'needs_confirmation',
                conflicts: [
                    {
                        type: 'overlap',
                        professionalId: ana,
                        startAt: at('09:00').toISOString(),
                        endAt: at('10:00').toISOString(),
                        clientName: 'Julieta Sosa',
                    },
                ],
            },
        });
        await create({ ...second, confirm: true });
        await create({ ...second, items: [item(bea)] });
    });

    it('dos turnos seguidos no se pisan', async () => {
        await create();
        await create({ startAt: at('10:00') });
        await create({ startAt: at('08:00') });
    });

    it('un turno que tapa a varios los avisa a todos, una sola vez', async () => {
        await create({ startAt: at('10:00') });
        await create({ startAt: at('11:00'), clientId: tomas });
        const res = await post({ items: [item(ana, { durationMinutes: 90 }), item(ana, { durationMinutes: 90 })] });
        expect(res.body.conflicts.map((c: { clientName: string }) => c.clientName)).toEqual(['Julieta Sosa', 'Tomás Quiroga']);
    });

    it('dos a la vez: entra uno solo', async () => {
        const results = await Promise.all([post(), post({ clientId: tomas }), post(), post({ clientId: tomas })]);
        expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409, 409]);
    });

    it('dos altas con el equipo en distinto orden no se traban', async () => {
        const results = await Promise.all(
            Array.from({ length: 6 }, (_, i) => post({ items: i % 2 ? [item(ana), item(bea)] : [item(bea), item(ana)] })),
        );
        // Ana y después Bea, o al revés: esos dos entran a la vez.
        expect(results.map((r) => r.status).sort()).toEqual([201, 201, 409, 409, 409, 409]);
    });

    it('borrar al cliente mientras se lo agenda: gana uno solo', async () => {
        for (let hour = 10; hour < 20; hour++) {
            const id = crypto.randomUUID();
            await admin.insert(clients).values({
                businessId: A, id, name: 'Zoe Paz', customValues: {}, acceptsReminders: false, isArchived: false,
            });
            const [booked, deleted] = await Promise.all([
                post({ clientId: id, startAt: at(`${hour}:00`) }),
                requestAs({ businessId: A }, clientsRouter, 'DELETE', `/${id}`),
            ]);
            expect([[201, 409], [409, 204]]).toContainEqual([booked.status, deleted.status]);
        }
    });

    it.each([
        ['de la profesional', ana],
        ['de todo el negocio', null],
    ])('avisa ausencias y fuera de horario juntos: %s', async (_, professionalId) => {
        await works(ana, '14:00', '18:00');
        await admin.insert(timeOff).values({
            businessId: A,
            id: crypto.randomUUID(),
            professionalId,
            startAt: at('00:00'),
            endAt: at('00:00', '05'),
            reason: 'Vacaciones',
        });
        const res = await post();
        expect(res.status).toBe(409);
        expect(res.body.conflicts).toEqual([
            {
                type: 'time_off',
                professionalId: ana,
                startAt: at('00:00').toISOString(),
                endAt: at('00:00', '05').toISOString(),
                reason: 'Vacaciones',
            },
            {
                type: 'outside_schedule',
                professionalId: ana,
                startAt: at('09:00').toISOString(),
                endAt: at('10:00').toISOString(),
            },
        ]);
        // El día siguiente ya está libre, y no atiende.
        expect((await post({ startAt: at('00:00', '05') })).body.conflicts).toMatchObject([{ type: 'outside_schedule' }]);
    });

    it('controla el horario con el reloj del negocio', async () => {
        await works(ana, '20:00', '23:00');
        await create({ startAt: at('21:30') });
    });
});

describe('consulta', () => {
    it('trae lo que toca el rango, en orden', async () => {
        const second = await create({ startAt: at('15:00') });
        const first = await create();
        const ids = async (from: string, to: string) =>
            (await list(at(from), at(to))).body.map(({ id }: { id: string }) => id);
        expect(await ids('00:00', '23:00')).toEqual([first.id, second.id]);
        expect(await ids('09:30', '12:00')).toEqual([first.id]);
        expect(await ids('10:00', '15:00')).toEqual([]);
        expect((await list(at('00:00'), new Date(at('00:00').getTime() + 46 * 86_400_000))).status).toBe(400);
        expect((await request('GET')).status).toBe(400);
    });

    it('filtra por profesional y trae el turno entero', async () => {
        const shared = await create({ items: [item(ana), item(bea)] });
        await create({ startAt: at('15:00') });
        const { body } = await day({}, `&professionalId=${bea}`);
        expect(body).toEqual([shared]);
    });

    it('otro negocio no lo ve', async () => {
        const { id } = await create();
        const other = { businessId: B };
        expect((await day(other)).body).toEqual([]);
        expect(await request('GET', `/${id}`, undefined, other)).toEqual(NOT_FOUND);
        expect((await team(other))).toEqual([]);
    });
});

describe('permisos', () => {
    it('una profesional solo se agenda a ella', async () => {
        await create({ items: [item(bea)] }, beatriz);
        const values = { startAt: at('15:00') };
        expect(await post({ ...values, items: [item(ana)] }, beatriz)).toEqual(forbidden('not_your_appointment'));
        expect(await post({ ...values, items: [item(bea), item(ana)] }, beatriz)).toEqual(forbidden('not_your_appointment'));
        // Es del equipo, pero no tiene ficha de profesional.
        expect(await post(values, { role: 'professional', userId: OWNER })).toEqual(forbidden('not_your_appointment'));
    });

    it('una profesional ve solo donde atiende', async () => {
        const own = await create({ items: [item(bea)] });
        const other = await create();
        expect((await day(beatriz)).body.map(({ id }: { id: string }) => id)).toEqual([own.id]);
        expect((await day(beatriz, `&professionalId=${ana}`)).body).toEqual([]);
        expect((await request('GET', `/${own.id}`, undefined, beatriz)).status).toBe(200);
        expect(await request('GET', `/${other.id}`, undefined, beatriz)).toEqual(NOT_FOUND);
        expect((await day({ role: 'professional', userId: OWNER })).body).toEqual([]);
    });

    it('el equipo trae a los activos, y a una profesional solo ella misma', async () => {
        expect(await team()).toEqual([
            { id: ana, name: 'Ana Ríos', photoUrl: null, schedule: [], timeOff: [] },
            { id: bea, name: 'Beatriz Luna', photoUrl: null, schedule: [], timeOff: [] },
        ]);
        expect((await team(beatriz)).map(({ id }: { id: string }) => id)).toEqual([bea]);
        expect(await team({ role: 'professional', userId: OWNER })).toEqual([]);
        await admin.update(professionals).set({ isActive: false }).where(eq(professionals.id, ana));
        expect((await team()).map(({ name }: { name: string }) => name)).toEqual(['Beatriz Luna']);
    });

    it('el equipo trae la semana de cada quien y las ausencias de ese rango', async () => {
        await works(ana, '14:00', '18:00');
        await works(ana, '09:00', '13:00');
        const away = { startAt: at('09:00'), endAt: at('12:00'), reason: 'Trámite' };
        const closed = { startAt: at('20:00'), endAt: at('10:00', '05'), reason: null };
        await admin.insert(timeOff).values([
            { businessId: A, id: crypto.randomUUID(), professionalId: ana, ...away },
            { businessId: A, id: crypto.randomUUID(), professionalId: null, ...closed },
            { businessId: A, id: crypto.randomUUID(), professionalId: ana, ...away, startAt: at('00:00', '05'), endAt: at('09:00', '05') },
        ]);
        const json = (value: object) => JSON.parse(JSON.stringify(value));
        const [first, second] = await team();
        expect(first.schedule).toEqual([
            { weekday: 1, startTime: '09:00', endTime: '13:00' },
            { weekday: 1, startTime: '14:00', endTime: '18:00' },
        ]);
        expect(first.timeOff).toEqual([json(away), json(closed)]);
        expect(second).toMatchObject({ schedule: [], timeOff: [json(closed)] });
        // De la ausencia ajena no se entera.
        expect((await team(beatriz))[0].timeOff).toEqual([json(closed)]);
        expect((await request('GET', '/team')).status).toBe(400);
    });

    it('en un turno compartido cada una ve solo sus precios', async () => {
        const { id, items } = await create({ items: [item(ana, { serviceId: color }), item(bea)] });
        expect(items.map((i: { price: number }) => i.price)).toEqual([40000, 15000]);
        const [listed] = (await day(beatriz)).body;
        const { body } = await request('GET', `/${id}`, undefined, beatriz);
        for (const seen of [listed, body]) {
            expect(seen.items[0]).toMatchObject({ serviceName: 'Color', professionalName: 'Ana Ríos' });
            expect(seen.items[0]).not.toHaveProperty('price');
            expect(seen.items[1].price).toBe(15000);
        }
    });

    it('desactivada ve sus turnos sin teléfono', async () => {
        const { id } = await create({ items: [item(bea)] });
        const inactive = { ...beatriz, isDeactivated: true };
        for (const { client } of [(await day(inactive)).body[0], (await request('GET', `/${id}`, undefined, inactive)).body]) {
            expect(client).toEqual({ id: juli, name: 'Julieta Sosa', phone: null });
        }
        expect(await post({ items: [item(bea)] }, inactive)).toEqual(forbidden('professional_inactive'));
    });

    it('con el plan vencido se consulta, pero no se guarda', async () => {
        await create();
        const expired = { access: { readOnly: true } as Ctx['access'] };
        expect((await day(expired)).body).toHaveLength(1);
        expect(await post({ startAt: at('15:00') }, expired)).toEqual(forbidden('read_only'));
    });

    it('sin sesión, 401', async () => {
        const server = createApp().listen(0);
        const res = await fetch(`http://localhost:${(server.address() as AddressInfo).port}/appointments`);
        server.close();
        expect(res.status).toBe(401);
    });
});

describe('edición', () => {
    const patch = (id: string, body: object, ctx?: Partial<Ctx>) => request('PATCH', `/${id}`, body, ctx);

    it('mover 15 minutos no choca consigo mismo', async () => {
        const created = await create({ items: [item(ana, { price: 12000, durationMinutes: 75 }), item(ana)] });
        const moved = await patch(created.id, { startAt: at('09:15') });
        expect(moved.status).toBe(200);
        expect(moved.body.items.map((i: { id: string }) => i.id)).toEqual(created.items.map((i: { id: string }) => i.id));
        expect(moved.body.items[0]).toMatchObject({ price: 12000, endAt: at('10:30').toISOString() });
        expect(moved.body).toMatchObject({ startAt: at('09:15').toISOString(), endAt: at('11:30').toISOString() });
        expect((await request('GET', `/${created.id}`)).body).toMatchObject(moved.body);
    });

    it('moverlo sobre otro avisa', async () => {
        await create();
        const { id } = await create({ startAt: at('15:00') });
        expect(await patch(id, { startAt: at('09:30') })).toMatchObject(conflict('needs_confirmation'));
        expect((await request('GET', `/${id}`)).body.startAt).toBe(at('15:00').toISOString());
        expect((await patch(id, { startAt: at('09:30'), confirm: true })).status).toBe(200);
    });

    it('cambiar las notas, el precio o el cliente de un turno superpuesto no avisa', async () => {
        await create();
        const { id, items } = await create({ startAt: at('09:30'), confirm: true });
        const kept = { id: items[0].id, ...item() };
        const { status, body } = await patch(id, { notes: 'Trae a su hija', clientId: tomas, items: [{ ...kept, price: 1 }] });
        expect(status).toBe(200);
        expect(body).toMatchObject({ notes: 'Trae a su hija', client: { id: tomas }, items: [{ price: 1 }] });
        expect((await patch(id, { notes: null })).body.notes).toBeNull();
    });

    it('se puede mover un turno viejo, con el servicio, la profesional y el cliente dados de baja', async () => {
        const { id, items } = await create();
        await admin.update(services).set({ isActive: false }).where(eq(services.id, cut));
        await admin.update(professionals).set({ isActive: false }).where(eq(professionals.id, ana));
        await admin.update(clients).set({ isArchived: true }).where(eq(clients.id, juli));
        expect((await patch(id, { startAt: at('12:00') })).status).toBe(200);
        expect((await patch(id, { items: [{ id: items[0].id, ...item() }] })).status).toBe(200);
        expect(await patch(id, { items: [{ id: items[0].id, ...item() }, item(bea)] })).toEqual(conflict('service_unavailable'));
    });

    it('agregar y quitar servicios recalcula el horario', async () => {
        const { id, items } = await create({ items: [item(ana, { price: 9000 })] });
        const first = { id: items[0].id, ...item() };
        const longer = (await patch(id, { items: [item(bea, { serviceId: color }), first] })).body;
        expect(longer.items).toMatchObject([
            { serviceId: color, startAt: at('09:00').toISOString(), price: 40000 },
            { id: items[0].id, startAt: at('11:00').toISOString(), price: 9000 },
        ]);
        expect(longer.endAt).toBe(at('12:00').toISOString());
        const shorter = (await patch(id, { items: [first] })).body;
        expect(shorter.items).toHaveLength(1);
        expect(shorter.endAt).toBe(at('10:00').toISOString());
        // Al cambiar de servicio, la duración y el precio son los del nuevo.
        expect((await patch(id, { items: [{ ...first, serviceId: color }] })).body).toMatchObject({
            endAt: at('11:00').toISOString(),
            items: [{ id: items[0].id, price: 40000 }],
        });
    });

    it('rechaza servicios que no son de ese turno, o repetidos', async () => {
        const { id, items } = await create();
        const other = await create({ startAt: at('15:00') });
        const own = { id: items[0].id, ...item() };
        for (const wrong of [[{ id: other.items[0].id, ...item() }], [own, own]]) {
            expect(await patch(id, { items: wrong })).toMatchObject({ status: 400, body: { code: 'bad_request' } });
        }
        expect((await request('GET', `/${other.id}`)).body).toMatchObject(other);
    });

    it('un turno cancelado no se edita', async () => {
        const { id } = await create();
        await request('PUT', `/${id}/status`, { status: 'cancelled' });
        expect(await patch(id, { notes: 'x' })).toEqual(conflict('appointment_closed'));
    });

    it('de otro negocio o inexistente, 404', async () => {
        const { id } = await create();
        expect(await patch(id, { notes: 'x' }, { businessId: B })).toEqual(NOT_FOUND);
        expect(await request('PUT', `/${id}/status`, { status: 'cancelled' }, { businessId: B })).toEqual(NOT_FOUND);
        expect(await patch(crypto.randomUUID(), { notes: 'x' })).toEqual(NOT_FOUND);
        expect((await request('GET', `/${id}`)).body.status).toBe('pending');
    });

    it('dos ediciones a la vez no se pisan', async () => {
        const { id } = await create();
        await Promise.all([patch(id, { notes: 'Nota' }), patch(id, { clientId: tomas }), patch(id, { startAt: at('11:00') })]);
        expect((await request('GET', `/${id}`)).body).toMatchObject({
            notes: 'Nota',
            client: { id: tomas },
            startAt: at('11:00').toISOString(),
        });
    });
});

describe('recuperar con otro horario', () => {
    const recover = (id: string, body: object = {}) => request('PATCH', `/${id}`, { recover: true, ...body });

    it('confirma y mueve en un solo paso', async () => {
        const { id } = await create();
        await request('PUT', `/${id}/status`, { status: 'cancelled' });
        await create({ clientId: tomas });
        expect((await recover(id)).body.code).toBe('needs_confirmation');
        // Avisó: sigue cancelado.
        expect((await request('GET', `/${id}`)).body.status).toBe('cancelled');
        const { status, body } = await recover(id, { startAt: at('15:00') });
        expect([status, body.status, body.startAt]).toEqual([200, 'confirmed', at('15:00').toISOString()]);
    });

    it('solo sirve para uno cancelado o ausente', async () => {
        const { id } = await create({ status: 'confirmed' });
        expect(await recover(id)).toEqual(conflict('invalid_status_change'));
        await admin.update(appointments).set({ status: 'completed' }).where(eq(appointments.id, id));
        expect(await recover(id)).toEqual(conflict('invalid_status_change'));
    });
});

describe('estados', () => {
    const change = (id: string, status: string, extra: object = {}, ctx?: Partial<Ctx>) =>
        request('PUT', `/${id}/status`, { status, ...extra }, ctx);

    it('cancelar libera el lugar y recuperarlo avisa', async () => {
        const { id } = await create();
        expect((await change(id, 'cancelled')).body.status).toBe('cancelled');
        await create({ clientId: tomas });
        const res = await change(id, 'confirmed');
        expect(res).toMatchObject({ status: 409, body: { code: 'needs_confirmation', conflicts: [{ clientName: 'Tomás Quiroga' }] } });
        expect((await change(id, 'confirmed', { confirm: true })).body.status).toBe('confirmed');
    });

    it('confirmar uno que ya ocupaba el lugar no avisa', async () => {
        await create();
        const { id } = await create({ startAt: at('09:30'), confirm: true });
        expect((await change(id, 'confirmed')).body.status).toBe('confirmed');
    });

    it('sin confirmar se puede marcar que no vino, y deja el lugar libre', async () => {
        const { id } = await create();
        expect((await change(id, 'absent')).body.status).toBe('absent');
        await create({ clientId: tomas });
    });

    it('rechaza cambios de estado que no existen', async () => {
        const { id } = await create({ status: 'confirmed' });
        for (const status of ['pending', 'confirmed', 'completed']) {
            expect(await change(id, status)).toEqual(conflict('invalid_status_change'));
        }
        await change(id, 'cancelled');
        expect(await change(id, 'absent')).toEqual(conflict('invalid_status_change'));
        expect((await change(id, 'otro')).status).toBe(400);
    });

    it('una profesional no toca lo de otra', async () => {
        const [own, shared, other] = [
            await create({ items: [item(bea)] }),
            await create({ startAt: at('12:00'), items: [item(bea), item(ana)] }),
            await create({ startAt: at('15:00') }),
        ];
        const edit = (id: string, body: object) => request('PATCH', `/${id}`, body, beatriz);
        expect((await edit(own.id, { notes: 'x' })).status).toBe(200);
        expect(await edit(own.id, { items: [{ id: own.items[0].id, ...item(ana) }] })).toEqual(forbidden('not_your_appointment'));
        expect((await change(own.id, 'confirmed', {}, beatriz)).status).toBe(200);
        expect(await edit(shared.id, { notes: 'x' })).toEqual(forbidden('not_your_appointment'));
        expect(await change(shared.id, 'cancelled', {}, beatriz)).toEqual(forbidden('not_your_appointment'));
        expect(await edit(other.id, { notes: 'x' })).toEqual(NOT_FOUND);
        expect(await change(other.id, 'cancelled', {}, beatriz)).toEqual(NOT_FOUND);
        for (const [ctx, code] of [
            [{ ...beatriz, isDeactivated: true }, 'professional_inactive'],
            [{ access: { readOnly: true } as Ctx['access'] }, 'read_only'],
        ] as const) {
            expect(await request('PATCH', `/${own.id}`, { notes: 'x' }, ctx)).toEqual(forbidden(code));
            expect(await change(own.id, 'cancelled', {}, ctx)).toEqual(forbidden(code));
        }
    });
});

describe('atender ahora', () => {
    const walkIn = (values: object = {}, ctx: Partial<Ctx> = {}) =>
        request('POST', '/walk-in', { clientId: null, items: [item()], ...values }, ctx);

    it('empieza en el minuto en curso, confirmado y sin cliente', async () => {
        const before = Math.floor(Date.now() / 60_000) * 60_000;
        const { status, body } = await walkIn({ startAt: at('09:00') });
        expect([status, body.status, body.source, body.client]).toEqual([201, 'confirmed', 'walk_in', null]);
        expect([before, before + 60_000]).toContain(Date.parse(body.startAt));
        expect((await walkIn({ clientId: tomas, items: [item(bea)] })).body.client.name).toBe('Tomás Quiroga');
    });

    it('avisa si está ocupado y respeta los mismos permisos', async () => {
        await walkIn();
        expect((await walkIn()).body).toMatchObject({ code: 'needs_confirmation', conflicts: [{ type: 'overlap', clientName: null }] });
        expect((await walkIn({ confirm: true })).status).toBe(201);
        expect(await walkIn({}, beatriz)).toEqual(forbidden('not_your_appointment'));
        expect((await walkIn({ items: [item(bea)] }, beatriz)).status).toBe(201);
        expect(await walkIn({ clientId: crypto.randomUUID(), confirm: true })).toEqual(conflict('client_unavailable'));
        expect(await walkIn({}, { access: { readOnly: true } as Ctx['access'] })).toEqual(forbidden('read_only'));
    });

    it('un turno común sigue pidiendo cliente', async () => {
        expect((await post({ clientId: null })).status).toBe(400);
    });
});

describe('completar', () => {
    const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    type Item = { id: string; price: number | null };
    type Work = { id: string; notes: string | null; itemIds: string[]; photos: { id: string; kind: string; url: string }[] };

    const complete = (id: string, body: object, ctx: Partial<Ctx> = {}) => request('PUT', `/${id}/completion`, body, ctx);
    /** Todo junto, con los precios que tenía. */
    const together = (items: Item[], work: object = {}) => ({
        items: items.map(({ id, price }) => ({ id, price })),
        works: [{ itemIds: items.map(({ id }) => id), notes: null, ...work }],
    });
    const upload = (id: string, workId: string, kind = 'before', ctx: Partial<Ctx> = {}, body: object = PNG) =>
        request('POST', `/${id}/works/${workId}/photos/${kind}`, body, ctx);
    const get = async (id: string) => (await request('GET', `/${id}`)).body;
    const commissions = async (id: string) =>
        (await admin.select().from(appointmentItems).where(eq(appointmentItems.appointmentId, id)))
            .sort((a, b) => a.startAt.getTime() - b.startAt.getTime())
            .map(({ commissionPct, commissionAmount }) => [commissionPct, commissionAmount]);
    const paths = async () => (await admin.select().from(workPhotos).where(eq(workPhotos.businessId, A)).orderBy(workPhotos.position)).map(({ path }) => path);

    beforeEach(() => {
        vi.mocked(uploadImage).mockClear();
        vi.mocked(removeImage).mockClear();
    });

    /** Color con Ana y corte con Beatriz, ya completado y todo junto. */
    async function completed(work: object = { notes: 'Color 7.1' }) {
        const { id, items } = await create({ items: [item(ana, { serviceId: color }), item(bea)] });
        const { status, body } = await complete(id, together(items, work));
        expect(status, JSON.stringify(body)).toBe(200);
        return body as { id: string; items: Item[]; works: Work[] };
    }

    it('guarda el precio final, el trabajo y la comisión de cada quien', async () => {
        await admin.update(professionals).set({ commissionPct: 33.33 }).where(eq(professionals.id, ana));
        const { id, items } = await create({ items: [item(ana, { price: null }), item(bea)] });
        const { body } = await complete(id, {
            items: [{ id: items[0].id, price: 10000 }, { id: items[1].id, price: null }],
            works: [{ itemIds: [items[1].id, items[0].id], notes: ' Desmechado ' }],
        });
        expect(body).toMatchObject({
            status: 'completed',
            items: [{ price: 10000 }, { price: null }],
            works: [{ notes: 'Desmechado', itemIds: [items[0].id, items[1].id], photos: [] }],
        });
        expect(await commissions(id)).toEqual([[33.33, 3333], [null, null]]);
        // En la agenda no viajan los trabajos.
        expect((await day()).body[0]).not.toHaveProperty('works');
    });

    it('corregir uno completado usa el porcentaje de aquel momento; reabrirlo, el nuevo', async () => {
        await admin.update(professionals).set({ commissionPct: 50 }).where(eq(professionals.id, ana));
        const { id, items } = await create();
        await complete(id, together(items));
        await admin.update(professionals).set({ commissionPct: 10 }).where(eq(professionals.id, ana));
        const [work] = (await get(id)).works;
        await complete(id, together([{ id: items[0].id, price: 20000 }], { id: work.id, notes: 'Quedó bien' }));
        expect(await commissions(id)).toEqual([[50, 10000]]);

        const reopened = await request('PUT', `/${id}/status`, { status: 'confirmed' });
        expect(reopened.body.status).toBe('confirmed');
        expect(await commissions(id)).toEqual([[null, null]]);
        expect((await get(id)).works).toMatchObject([{ id: work.id, notes: 'Quedó bien', itemIds: [items[0].id] }]);
        await complete(id, together([{ id: items[0].id, price: 20000 }], { id: work.id }));
        expect(await commissions(id)).toEqual([[10, 2000]]);
    });

    it('sube fotos al bucket privado y las muestra con un enlace', async () => {
        const { id, works: [work] } = await completed();
        const { status, body } = await upload(id, work!.id, 'after');
        expect(status).toBe(201);
        await upload(id, work!.id);
        const [path] = await paths();
        expect(path).toMatch(new RegExp(`^${A}/works/`));
        expect(vi.mocked(uploadImage).mock.calls[0]![2]).toBe('private');
        const { photos } = (await get(id)).works[0];
        expect(photos.map(({ kind }: { kind: string }) => kind)).toEqual(['after', 'before']);
        expect(photos[0]).toEqual({ id: body.id, kind: 'after', url: `https://firmada/${path}` });
    });

    it('separar, juntar y quitar mueve las fotos sin perder ninguna', async () => {
        const { id, items, works: [work] } = await completed();
        const ids: string[] = [];
        for (const kind of ['before', 'after', 'other']) ids.push((await upload(id, work!.id, kind)).body.id);
        const prices = together(items).items;

        const split = await complete(id, {
            items: prices,
            works: [
                { id: work!.id, itemIds: [items[0]!.id], notes: 'Color', photoIds: [ids[0]] },
                { itemIds: [items[1]!.id], notes: 'Corte', photoIds: [ids[1]] },
            ],
        });
        const [first, second] = split.body.works as Work[];
        // La tercera no se nombró: queda en su trabajo.
        expect(first!.photos.map((photo) => photo.id)).toEqual([ids[0], ids[2]]);
        expect(second!.photos.map((photo) => photo.id)).toEqual([ids[1]]);

        // Sin nombrar ninguna, cada una sigue en el suyo.
        const same = await complete(id, {
            items: prices,
            works: [first!, second!].map((work) => ({ id: work.id, itemIds: work.itemIds, notes: work.notes })),
        });
        expect(same.body.works.map((work: Work) => work.photos.length)).toEqual([2, 1]);

        // Queda el segundo; las del primero que nadie nombró pasan a él.
        const [, , removedPath] = await paths();
        const joined = await complete(id, {
            items: prices,
            works: [{ id: second!.id, itemIds: items.map((i) => i.id), notes: null, photoIds: [ids[0]] }],
            removedPhotoIds: [ids[2]],
        });
        expect(joined.body.works).toHaveLength(1);
        expect(joined.body.works[0].photos.map((photo: { id: string }) => photo.id)).toEqual([ids[0], ids[1]]);
        expect(vi.mocked(removeImage).mock.calls.filter(([path]) => path)).toEqual([[removedPath, 'private']]);
        expect(await admin.select().from(worksTable).where(eq(worksTable.appointmentId, id))).toHaveLength(1);
    });

    it('al quitar un servicio de uno reabierto, sus notas y fotos quedan', async () => {
        const { id, items } = await create({ items: [item(ana, { serviceId: color }), item(bea)] });
        const { body } = await complete(id, {
            items: together(items).items,
            works: items.map((i: Item, n: number) => ({ itemIds: [i.id], notes: `Trabajo ${n + 1}` })),
        });
        await upload(id, body.works[1].id);
        await request('PUT', `/${id}/status`, { status: 'confirmed' });
        await request('PATCH', `/${id}`, { items: [{ id: items[0].id, ...item(ana, { serviceId: color }) }] });
        const orphan = (await get(id)).works.find((work: Work) => !work.itemIds.length);
        expect(orphan).toMatchObject({ notes: 'Trabajo 2', photos: [{ kind: 'before' }] });
        const again = await complete(id, together([items[0]], { id: body.works[0].id }));
        expect(again.body.works).toMatchObject([{ photos: [{ kind: 'before' }] }]);
    });

    it('rechaza lo que no cierra con el turno', async () => {
        const { id, items } = await create({ items: [item(ana, { serviceId: color }), item(bea)] });
        const ok = together(items);
        for (const body of [
            { ...ok, items: ok.items.slice(1) },
            { ...ok, items: [ok.items[0], ok.items[0]] },
            { ...ok, works: [{ itemIds: [items[0].id], notes: null }] },
            { ...ok, works: [...ok.works, { itemIds: [items[0].id], notes: null }] },
            { ...ok, works: [{ ...ok.works[0], id: crypto.randomUUID() }] },
            { ...ok, works: [{ ...ok.works[0], photoIds: [crypto.randomUUID()] }] },
            { ...ok, works: [] },
            { ...ok, items: [{ ...ok.items[0], price: -1 }, ok.items[1]] },
        ]) {
            expect((await complete(id, body)).status).toBe(400);
        }
        expect((await get(id)).status).toBe('pending');
        await request('PUT', `/${id}/status`, { status: 'cancelled' });
        expect(await complete(id, ok)).toEqual(conflict('invalid_status_change'));
    });

    it('una foto va solo a un trabajo propio de un turno completado', async () => {
        const { id, works: [work] } = await completed();
        const workId = work!.id;
        for (const [path, ctx] of [
            [`/${id}/works/${crypto.randomUUID()}/photos/before`, {}],
            [`/${crypto.randomUUID()}/works/${workId}/photos/before`, {}],
            [`/${id}/works/${workId}/photos/before`, { businessId: B }],
        ] as const) {
            expect(await request('POST', path, PNG, ctx)).toEqual(NOT_FOUND);
        }
        expect(await upload(id, workId, 'before', beatriz)).toEqual(forbidden('not_your_appointment'));
        // Se subieron y no se pudieron guardar: no quedan sueltas.
        expect(vi.mocked(removeImage).mock.calls.every(([path, bucket]) => path && bucket === 'private')).toBe(true);
        expect(vi.mocked(removeImage)).toHaveBeenCalledTimes(4);

        vi.mocked(uploadImage).mockClear();
        expect((await upload(id, workId, 'selfie')).status).toBe(400);
        expect((await upload(id, workId, 'before', {}, Buffer.from('<svg/>'))).status).toBe(400);
        expect(await upload(id, workId, 'before', { access: { readOnly: true } as Ctx['access'] })).toEqual(forbidden('read_only'));
        expect(uploadImage).not.toHaveBeenCalled();

        await request('PUT', `/${id}/status`, { status: 'confirmed' });
        expect(await upload(id, workId)).toEqual(conflict('invalid_status_change'));
        expect(await paths()).toEqual([]);
    });

    it('hasta 20 fotos por turno, aunque lleguen juntas', async () => {
        const { id, works: [work] } = await completed();
        await admin.insert(workPhotos).values(
            Array.from({ length: 18 }, (_, position) => ({
                businessId: A, id: crypto.randomUUID(), workId: work!.id, path: `p${position}`, kind: 'other' as const, position,
            })),
        );
        const results = await Promise.all(Array.from({ length: 4 }, () => upload(id, work!.id)));
        expect(results.map(({ status }) => status).sort()).toEqual([201, 201, 409, 409]);
        expect(await paths()).toHaveLength(20);
    });

    it('una profesional completa solo lo suyo', async () => {
        const own = await create({ items: [item(bea)] });
        const shared = await create({ startAt: at('12:00'), items: [item(ana), item(bea)] });
        const other = await create({ startAt: at('15:00') });
        expect((await complete(own.id, together(own.items), beatriz)).status).toBe(200);
        expect(await complete(shared.id, together(shared.items), beatriz)).toEqual(forbidden('not_your_appointment'));
        expect(await complete(other.id, together(other.items), beatriz)).toEqual(NOT_FOUND);
        expect(await complete(own.id, together(own.items), { ...beatriz, isDeactivated: true })).toEqual(forbidden('professional_inactive'));
        // El compartido lo ve entero, sin el precio ajeno.
        await complete(shared.id, together(shared.items, { notes: 'Para las dos' }));
        const { body } = await request('GET', `/${shared.id}`, undefined, beatriz);
        expect(body.works[0].notes).toBe('Para las dos');
        expect(body.items[0]).not.toHaveProperty('price');
    });
});
