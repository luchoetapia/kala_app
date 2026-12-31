import { eq, inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, beforeEach, describe, expect, inject, it, vi } from 'vitest';

import type { Ctx } from '../src/business/context.js';
import { pool } from '../src/db/client.js';
import { appointmentItems, appointments, workPhotos, works } from '../src/db/schema/appointments.js';
import { businesses, users } from '../src/db/schema/auth.js';
import { clients } from '../src/db/schema/clients.js';
import { professionals } from '../src/db/schema/professional.js';
import { services } from '../src/db/schema/services.js';
import { worksRouter } from '../src/routes/works.js';
import { requestAs } from './requestAs.js';

vi.mock('../src/storage/storage.js', () => ({
    signedUrls: async (paths: string[]) => new Map(paths.map((path) => [path, `https://firmada/${path}`])),
}));

const adminPool = new Pool({ connectionString: inject('testAdminUrl') });
const admin = drizzle(adminPool);

const A = 'works-a';
const B = 'works-b';
const OWNER = 'works-owner';
const BEA_USER = 'works-bea';
const [ana, bea, juli, tomas, cut, color] = Array.from({ length: 6 }, () => crypto.randomUUID()) as [
    string, string, string, string, string, string,
];
const beatriz = { role: 'professional', userId: BEA_USER } as const;

const get = async (query = '', ctx: Partial<Ctx> = {}) => {
    const res = await requestAs({ businessId: A, userId: OWNER, ...ctx }, worksRouter, 'GET', `/${query}`);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body as { items: { id: string; [key: string]: unknown }[]; total: number };
};
const notes = async (query = '', ctx: Partial<Ctx> = {}) => (await get(query, ctx)).items.map((work) => work.notes);

type Item = { professionalId?: string; serviceId?: string };
type Values = { notes?: string | null; items?: Item[]; photos?: string[] };

/** Un turno con sus trabajos, uno atrás de otro: cada servicio dura una hora desde las 9. */
async function appointment(
    day: string,
    list: Values[],
    { businessId = A, clientId = juli as string | null, status = 'completed' as 'completed' | 'confirmed' } = {},
) {
    const id = crypto.randomUUID();
    const at = (hour: number) => new Date(`${day}T${String(hour).padStart(2, '0')}:00:00-03:00`);
    await admin.insert(appointments).values({
        businessId, id, clientId, status, source: clientId ? 'panel' : 'walk_in', startAt: at(9), endAt: at(20),
    });
    let hour = 9;
    for (const { notes = null, items = [{}], photos = [] } of list) {
        const workId = crypto.randomUUID();
        await admin.insert(works).values({ businessId, id: workId, appointmentId: id, notes });
        for (const { professionalId = ana, serviceId = cut } of items) {
            await admin.insert(appointmentItems).values({
                businessId, id: crypto.randomUUID(), appointmentId: id, workId, professionalId, serviceId, price: 15000,
                startAt: at(hour), endAt: at(++hour),
            });
        }
        for (const [position, path] of photos.entries()) {
            await admin.insert(workPhotos).values({ businessId, id: crypto.randomUUID(), workId, path, kind: 'after', position });
        }
    }
    return id;
}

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
    for (const businessId of [A, B]) {
        await admin.insert(clients).values(
            [
                { id: juli, name: 'Julieta Sosa', phone: '+5491155550101' },
                { id: tomas, name: 'Tomás Quiroga' },
            ].map((client) => ({ businessId, customValues: {}, acceptsReminders: false, isArchived: false, ...client })),
        );
        await admin.insert(services).values(
            [
                { id: cut, name: 'Corte', durationMinutes: 60, price: 15000 },
                { id: color, name: 'Color', durationMinutes: 60, price: 40000 },
            ].map((service) => ({ businessId, isActive: true, isBookableOnline: false, ...service })),
        );
        await admin.insert(professionals).values([
            { businessId, id: ana, name: 'Ana Ríos', isActive: true },
            { businessId, id: bea, name: 'Beatriz Luna', isActive: true, userId: businessId === A ? BEA_USER : null },
        ]);
    }
});
afterAll(async () => {
    await clean();
    await adminPool.end();
    await pool.end();
});

describe('trabajos realizados', () => {
    it('muestra cada trabajo con lo suyo, sin el teléfono ni la ruta de las fotos', async () => {
        const appointmentId = await appointment('2027-01-04', [
            { notes: 'Color 7.1', items: [{ serviceId: color }, {}], photos: ['a.png', 'b.png'] },
            { notes: 'Peinado' },
        ]);
        const { items, total } = await get();
        expect(total).toBe(2);
        expect(items[1]).toEqual({
            id: expect.any(String),
            appointmentId,
            notes: 'Color 7.1',
            startAt: '2027-01-04T12:00:00.000Z',
            endAt: '2027-01-04T14:00:00.000Z',
            client: { id: juli, name: 'Julieta Sosa' },
            isShared: false,
            items: ['Color', 'Corte'].map((serviceName) => ({
                id: expect.any(String), serviceName, professionalName: 'Ana Ríos', price: 15000,
            })),
            photos: ['a.png', 'b.png'].map((path) => ({ id: expect.any(String), kind: 'after', url: `https://firmada/${path}` })),
        });
    });

    it('van del más nuevo al más viejo, y las páginas no repiten ni pierden ninguno', async () => {
        for (const day of ['2027-01-04', '2027-01-06', '2027-01-05']) await appointment(day, [{ notes: day }]);
        for (let i = 0; i < 3; i++) await appointment('2027-01-05', [{ notes: '2027-01-05' }]);
        const pages = await Promise.all([1, 2, 3].map((page) => get(`?page=${page}&pageSize=2`)));
        expect(pages.map(({ total }) => total)).toEqual([6, 6, 6]);
        const all = pages.flatMap(({ items }) => items);
        expect(new Set(all.map(({ id }) => id)).size).toBe(6);
        expect(all.map((work) => work.notes)).toEqual(['2027-01-06', ...Array(4).fill('2027-01-05'), '2027-01-04']);
        expect(await get('?page=9')).toEqual({ items: [], total: 6 });
    });

    it('no muestra los de un turno reabierto, los que quedaron sin servicios ni los de otro negocio', async () => {
        await appointment('2027-01-04', [{}], { status: 'confirmed' });
        await appointment('2027-01-04', [{ items: [] }]);
        await appointment('2027-01-04', [{}], { businessId: B });
        expect(await get()).toEqual({ items: [], total: 0 });
    });

    it('filtra por cliente', async () => {
        await appointment('2027-01-04', [{ notes: 'de Julieta' }]);
        await appointment('2027-01-05', [{ notes: 'de Tomás' }], { clientId: tomas });
        await appointment('2027-01-06', [{ notes: 'sin cliente' }], { clientId: null });
        expect((await get()).items[0]!.client).toBeNull();
        expect(await notes(`?clientId=${tomas}`)).toEqual(['de Tomás']);
        expect((await get(`?clientId=${crypto.randomUUID()}`)).total).toBe(0);
    });

    it('busca en el nombre y en las notas, sin tildes ni comodines', async () => {
        await appointment('2027-01-04', [{ notes: 'Decoloración 100%' }]);
        await appointment('2027-01-05', [{ notes: null }], { clientId: tomas });
        await appointment('2027-01-06', [{ notes: 'Baño de luz' }], { clientId: null });
        expect(await notes('?search=TOMAS')).toEqual([null]);
        expect(await notes('?search=decoloracion')).toEqual(['Decoloración 100%']);
        expect(await notes('?search=bano')).toEqual(['Baño de luz']);
        expect(await notes(`?search=${encodeURIComponent('%')}`)).toEqual(['Decoloración 100%']);
    });

    it('profesional y servicio tienen que coincidir en el mismo servicio', async () => {
        await appointment('2027-01-04', [{ notes: 'cruzado', items: [{ serviceId: color }, { professionalId: bea }] }]);
        await appointment('2027-01-05', [{ notes: 'color de Beatriz', items: [{ professionalId: bea, serviceId: color }] }]);
        expect(await notes(`?professionalId=${bea}`)).toEqual(['color de Beatriz', 'cruzado']);
        expect(await notes(`?serviceId=${color}`)).toEqual(['color de Beatriz', 'cruzado']);
        expect(await notes(`?professionalId=${bea}&serviceId=${color}`)).toEqual(['color de Beatriz']);
    });

    it('cada profesional ve solo donde atendió, sin precios ajenos', async () => {
        await appointment('2027-01-04', [{ notes: 'de Ana' }]);
        await appointment('2027-01-05', [{ notes: 'entre las dos', items: [{ serviceId: color }, { professionalId: bea }] }]);
        await appointment('2027-01-06', [{ notes: 'de Beatriz', items: [{ professionalId: bea }] }, { notes: 'mismo turno, de Ana' }]);
        await appointment('2027-01-07', [{ notes: 'solo de Beatriz', items: [{ professionalId: bea }] }]);

        const { items, total } = await get('', beatriz);
        expect(total).toBe(3);
        expect(items.map((work) => [work.notes, work.isShared])).toEqual([
            ['solo de Beatriz', false], ['de Beatriz', true], ['entre las dos', true],
        ]);
        const [theirs, own] = items[2]!.items as object[];
        expect(theirs).toEqual({ id: expect.any(String), serviceName: 'Color', professionalName: 'Ana Ríos' });
        expect(own).toMatchObject({ professionalName: 'Beatriz Luna', price: 15000 });
        // Los filtros no abren lo ajeno.
        expect(await notes(`?professionalId=${ana}`, beatriz)).toEqual(['entre las dos']);
        expect(await notes('?search=de%20ana', beatriz)).toEqual([]);
        // Inactiva los sigue viendo; quien no atiende, ninguno.
        await admin.update(professionals).set({ isActive: false }).where(eq(professionals.id, bea));
        expect((await get('', { ...beatriz, isDeactivated: true })).total).toBe(3);
        expect(await get('', { role: 'professional', userId: OWNER })).toEqual({ items: [], total: 0 });
    });

    it('rechaza filtros inválidos', async () => {
        const { status } = await requestAs({ businessId: A, userId: OWNER }, worksRouter, 'GET', '/?clientId=1');
        expect(status).toBe(400);
    });
});
