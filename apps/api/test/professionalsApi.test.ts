import type { AddressInfo } from 'node:net';

import type { Access } from '@kala_app/shared';
import { eq, inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import express from 'express';
import { Pool } from 'pg';
import { afterAll, beforeEach, describe, expect, inject, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import type { Ctx } from '../src/business/context.js';
import { pool } from '../src/db/client.js';
import { businesses, invitations, memberships, users } from '../src/db/schema/auth.js';
import { sendEmail } from '../src/email/sendEmail.js';
import { handleErrors } from '../src/handleErrors.js';
import { professionalsRouter } from '../src/routes/professionals.js';
import { removeImage, uploadImage } from '../src/storage/storage.js';

vi.mock('../src/email/sendEmail.js', () => ({ sendEmail: vi.fn() }));
vi.mock('../src/storage/storage.js', () => ({
    uploadImage: vi.fn(async (folder: string) => `${folder}/${crypto.randomUUID()}.png`),
    removeImage: vi.fn(),
    publicUrl: (path: string | null) => path && `https://img/${path}`,
}));

const adminPool = new Pool({ connectionString: inject('testAdminUrl') });
const admin = drizzle(adminPool);

const A = 'professionals-a';
const B = 'professionals-b';
const BEL = 'professionals-bel';
const HOUR = 3_600_000;
const fromNow = (hours: number) => new Date(Date.now() + hours * HOUR).toISOString();
const slot = (weekday: number, startTime = '09:00', endTime = '13:00') => ({ weekday, startTime, endTime });
const ana = { name: 'Ana', phone: '11 5555-0101', commissionPct: 40, schedule: [slot(1), slot(3)] };

const access = (extra: Partial<Access> = {}): Access => ({
    features: ['commissions'],
    limits: { professionals: 5, reminders: 0, ai_messages: 0 },
    readOnly: false,
    unknownKeys: [],
    ...extra,
});
const withLimit = (professionals: number) => ({ access: access({ limits: { professionals, reminders: 0, ai_messages: 0 } }) });

async function clean() {
    await admin.delete(businesses).where(inArray(businesses.id, [A, B]));
    await admin.delete(users);
}
beforeEach(async () => {
    vi.mocked(sendEmail).mockReset();
    vi.mocked(uploadImage).mockClear();
    vi.mocked(removeImage).mockClear();
    await clean();
    await admin.insert(users).values({ id: BEL, name: 'Bel', email: 'bel@example.com', emailVerified: true });
    await admin.insert(businesses).values([A, B].map((id) => ({ id, name: id, slug: id, createdAt: new Date() })));
    await admin.insert(memberships).values(
        [A, B].map((businessId) => ({ id: `${businessId}-bel`, businessId, userId: BEL, role: 'owner', createdAt: new Date() })),
    );
});
afterAll(async () => {
    await clean();
    await adminPool.end();
    await pool.end();
});

async function send(app: express.Express, method: string, path: string, body?: object, cookie = '') {
    const server = app.listen(0);
    try {
        const res = await fetch(`http://localhost:${(server.address() as AddressInfo).port}${path}`, {
            method,
            headers: {
                origin: 'http://localhost:5173',
                cookie,
                connection: 'close',
                ...(body && { 'content-type': body instanceof Uint8Array ? 'image/png' : 'application/json' }),
            },
            body: body instanceof Uint8Array ? new Uint8Array(body) : body && JSON.stringify(body),
        });
        const text = await res.text();
        return { status: res.status, body: text ? JSON.parse(text) : null, cookies: res.headers.getSetCookie() };
    } finally {
        server.close();
    }
}

async function request(method: string, path = '', body?: object, ctx: Partial<Ctx> = {}) {
    const app = express();
    app.use(express.json());
    app.use((_req, res, next) => {
        res.locals.ctx = { userId: BEL, businessId: A, role: 'owner', access: access(), plan: null, isDeactivated: false, ...ctx };
        next();
    });
    app.use('/professionals', professionalsRouter);
    app.use(handleErrors);
    const { status, body: data } = await send(app, method, `/professionals${path}`, body);
    return { status, body: data };
}
const create = async (values: object = {}, ctx: Partial<Ctx> = {}) => {
    const res = await request('POST', '', { ...ana, ...values }, ctx);
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body;
};
const invite = (email: string) => ({ access: { type: 'email', email } });
const NOT_FOUND = { status: 404, body: { code: 'not_found' } };

describe('alta, ficha y edición', () => {
    it('guarda todo junto y no lo muestra a otro negocio', async () => {
        const created = await create({ name: ' Ana ' });
        expect(created).toEqual({ ...ana, id: created.id, isActive: true, photoUrl: null, user: null, timeOff: [] });
        expect(await request('GET', `/${created.id}`)).toEqual({ status: 200, body: created });

        const other = { businessId: B };
        expect((await request('GET', '', undefined, other)).body).toEqual({ items: [], total: 0 });
        expect(await request('GET', `/${created.id}`, undefined, other)).toEqual(NOT_FOUND);
        expect(await request('PATCH', `/${created.id}`, { name: 'X' }, other)).toEqual(NOT_FOUND);
        expect(await request('POST', `/${created.id}/time-off`, { startAt: fromNow(1), endAt: fromNow(2), reason: null }, other)).toEqual(NOT_FOUND);
    });

    it('edita solo lo que llega y reemplaza la semana entera', async () => {
        const { id } = await create();
        expect((await request('PATCH', `/${id}`, { phone: null })).body).toMatchObject({ ...ana, phone: null });
        const schedule = [slot(2, '08:00', '12:00'), slot(2, '16:00', '20:00')];
        expect((await request('PATCH', `/${id}`, { schedule: [...schedule].reverse() })).body).toMatchObject({ name: 'Ana', schedule });
        expect((await request('PATCH', `/${id}`, { schedule: [] })).body.schedule).toEqual([]);
    });

    it('no deja definir desde afuera el usuario ni la foto', async () => {
        const { id } = await create({ userId: BEL, photoPath: 'otro/foto.webp' });
        await request('PATCH', `/${id}`, { userId: BEL, photoPath: 'otro/foto.webp', invitationId: 'x' });
        const { rows } = await adminPool.query('select user_id, photo_path, invitation_id from professionals where id = $1', [id]);
        expect(rows).toEqual([{ user_id: null, photo_path: null, invitation_id: null }]);
    });

    it('sin comisiones en el plan no se cargan, pero se puede editar una ficha que ya las tenía', async () => {
        const basic = { access: access({ features: [] }) };
        const denied = { status: 403, body: { code: 'feature_not_available', feature: 'commissions' } };
        expect(await request('POST', '', ana, basic)).toEqual(denied);
        await create({ commissionPct: null }, basic);

        const { id } = await create();
        expect((await request('PATCH', `/${id}`, { name: 'Ana Paz', commissionPct: 40 }, basic)).status).toBe(200);
        expect(await request('PATCH', `/${id}`, { commissionPct: 50 }, basic)).toEqual(denied);
        expect((await request('PATCH', `/${id}`, { commissionPct: null }, basic)).status).toBe(200);
    });
});

describe('foto', () => {
    const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const uploaded = async (call: number) => (await vi.mocked(uploadImage).mock.results[call]!.value) as string;

    it('se sube, se cambia y se quita', async () => {
        const { id } = await create();
        const first = await request('PUT', `/${id}/photo`, PNG);
        expect(first).toMatchObject({ status: 200, body: { id, name: 'Ana', photoUrl: `https://img/${await uploaded(0)}` } });
        expect(first.body).not.toHaveProperty('photoPath');
        expect(vi.mocked(uploadImage).mock.calls[0]).toEqual([`${A}/professionals`, { bytes: PNG, type: 'image/png', extension: 'png' }, 'public']);
        expect((await request('GET', `/${id}`)).body).toEqual(first.body);
        expect((await request('GET')).body.items[0].photoUrl).toBe(first.body.photoUrl);

        expect((await request('PUT', `/${id}/photo`, PNG)).body.photoUrl).toBe(`https://img/${await uploaded(1)}`);
        expect(vi.mocked(removeImage)).toHaveBeenLastCalledWith(await uploaded(0), 'public');

        expect(await request('DELETE', `/${id}/photo`)).toMatchObject({ status: 200, body: { photoUrl: null } });
        expect(vi.mocked(removeImage)).toHaveBeenLastCalledWith(await uploaded(1), 'public');
    });

    it('editar los datos la conserva', async () => {
        const { id } = await create();
        const { photoUrl } = (await request('PUT', `/${id}/photo`, PNG)).body;
        expect((await request('PATCH', `/${id}`, { name: 'Ana Paz' })).body).toMatchObject({ name: 'Ana Paz', photoUrl });
    });

    it('la de otro negocio no se toca, y lo subido no queda suelto', async () => {
        const { id } = await create();
        const { photoUrl } = (await request('PUT', `/${id}/photo`, PNG)).body;
        vi.mocked(removeImage).mockClear();

        const other = { businessId: B };
        expect(await request('PUT', `/${id}/photo`, PNG, other)).toEqual(NOT_FOUND);
        expect(await request('DELETE', `/${id}/photo`, undefined, other)).toEqual(NOT_FOUND);
        expect(vi.mocked(removeImage).mock.calls.map(([path]) => path).filter(Boolean)).toEqual([await uploaded(1)]);
        expect((await request('GET', `/${id}`)).body.photoUrl).toBe(photoUrl);
    });

    it('si falla la base, borra lo subido y conserva la anterior', async () => {
        const { id } = await create();
        const { photoUrl } = (await request('PUT', `/${id}/photo`, PNG)).body;
        vi.mocked(removeImage).mockClear();
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        // Postgres no acepta ese carácter en un texto.
        vi.mocked(uploadImage).mockResolvedValueOnce('ruta\0rota');

        expect((await request('PUT', `/${id}/photo`, PNG)).status).toBe(500);
        log.mockRestore();
        expect(vi.mocked(removeImage).mock.calls).toEqual([['ruta\0rota', 'public']]);
        expect((await request('GET', `/${id}`)).body.photoUrl).toBe(photoUrl);
    });

    it('rechaza lo que no es una imagen, sin subir nada', async () => {
        const { id } = await create();
        for (const body of [Buffer.from('<svg/>'), {}, undefined]) {
            expect(await request('PUT', `/${id}/photo`, body)).toMatchObject({ status: 400, body: { code: 'bad_request' } });
        }
        expect((await request('PUT', `/${id}/photo`, Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)]))).status).toBe(413);
        expect(vi.mocked(uploadImage)).not.toHaveBeenCalled();
    });
});

describe('cupo del plan', () => {
    const full = { status: 403, body: { code: 'limit_reached', limit: 'professionals', max: 1 } };

    it('cuenta solo activos, al crear y al reactivar', async () => {
        const one = withLimit(1);
        const { id } = await create({}, one);
        expect(await request('POST', '', ana, one)).toEqual(full);
        expect((await request('PATCH', `/${id}`, { isActive: true, name: 'Ana Paz' }, one)).status).toBe(200);

        await request('PATCH', `/${id}`, { isActive: false }, one);
        expect((await request('GET', '/summary', undefined, one)).body).toEqual({ active: 0, limit: 1, includesMe: false });
        await create({}, one);
        expect(await request('PATCH', `/${id}`, { isActive: true }, one)).toEqual(full);
    });

    it('altas simultáneas no lo pasan', async () => {
        const results = await Promise.all(Array.from({ length: 6 }, () => request('POST', '', ana, withLimit(2))));
        expect(results.map((r) => r.status).sort()).toEqual([201, 201, 403, 403, 403, 403]);
    });
});

describe('listado', () => {
    const list = async (query: string) => {
        const { body } = await request('GET', query);
        return [body.total, ...body.items.map((p: { name: string }) => p.name)];
    };

    it('busca, filtra, ordena y pagina', async () => {
        await create({ name: 'Ángela', schedule: [slot(1), slot(1, '15:00', '19:00'), slot(6)] });
        await create({ name: 'bruno', phone: null, schedule: [slot(6)] });
        const { id } = await create({ name: 'Zoe', phone: '11 4444-9999', schedule: [] });
        await request('PATCH', `/${id}`, { isActive: false });

        expect(await list('')).toEqual([3, 'Ángela', 'bruno', 'Zoe']);
        expect(await list('?sort=-name')).toEqual([3, 'Zoe', 'bruno', 'Ángela']);
        expect(await list('?search=ANGELA')).toEqual([1, 'Ángela']);
        expect(await list('?search=4444')).toEqual([1, 'Zoe']);
        expect(await list('?status=active')).toEqual([2, 'Ángela', 'bruno']);
        expect(await list('?status=inactive')).toEqual([1, 'Zoe']);
        expect(await list('?weekdays=6')).toEqual([2, 'Ángela', 'bruno']);
        expect(await list('?weekdays=1,6')).toEqual([1, 'Ángela']);
        expect(await list('?page=2&pageSize=2')).toEqual([3, 'Zoe']);
        expect((await request('GET', '?search=angela')).body.items[0].weekdays).toEqual([1, 6]);
    });

    it('avisa la ausencia actual o de los próximos 7 días, no las demás', async () => {
        const { id } = await create();
        const upcoming = async () => (await request('GET')).body.items[0].upcomingTimeOff;
        const add = (from: number, to: number) => request('POST', `/${id}/time-off`, { startAt: fromNow(from), endAt: fromNow(to), reason: null });
        await add(-48, -24);
        await add(24 * 8, 24 * 9);
        expect(await upcoming()).toBeNull();
        const { body: soon } = await add(48, 72);
        expect(await upcoming()).toEqual(soon);
        const { body: current } = await add(-1, 1);
        expect(await upcoming()).toEqual(current);
    });
});

describe('ausencias', () => {
    it('se agregan, salen en la ficha y se quitan', async () => {
        const { id } = await create();
        const other = await create({ name: 'Otra' });
        const absence = { startAt: fromNow(24), endAt: fromNow(48), reason: 'Vacaciones' };
        const { status, body: added } = await request('POST', `/${id}/time-off`, { ...absence, professionalId: other.id });
        expect([status, added]).toEqual([201, { ...absence, id: added.id, professionalId: id }]);
        expect((await request('GET', `/${id}`)).body.timeOff).toEqual([added]);

        expect(await request('DELETE', `/${other.id}/time-off/${added.id}`)).toEqual(NOT_FOUND);
        expect(await request('DELETE', `/${id}/time-off/${added.id}`)).toEqual({ status: 204, body: null });
        expect(await request('DELETE', `/${id}/time-off/${added.id}`)).toEqual(NOT_FOUND);
    });
});

describe('usuario', () => {
    it('la dueña se agrega a sí misma una sola vez', async () => {
        const me = { access: { type: 'me' } };
        expect((await create(me)).user).toEqual({ status: 'active', email: 'bel@example.com', isMe: true });
        expect((await request('GET', '/summary')).body).toEqual({ active: 1, limit: 5, includesMe: true });
        for (const again of [me, invite('BEL@example.com')]) {
            expect(await request('POST', '', { ...ana, ...again })).toEqual({ status: 409, body: { code: 'user_taken' } });
        }
        expect((await request('GET')).body.total).toBe(1);
    });

    it('invita, y volver a invitar reemplaza la anterior', async () => {
        const { id, user } = await create(invite(' Ana@Example.com '));
        expect(user).toEqual({ status: 'invited', email: 'ana@example.com', isMe: false });
        expect(vi.mocked(sendEmail).mock.lastCall![0].to).toBe('ana@example.com');
        expect(await request('POST', '', { ...ana, ...invite('ana@example.com') })).toEqual({ status: 409, body: { code: 'already_invited' } });

        expect((await request('PATCH', `/${id}`, invite('ana@example.com'))).status).toBe(200);
        expect((await request('PATCH', `/${id}`, invite('ana.paz@example.com'))).body.user.email).toBe('ana.paz@example.com');
        const sent = await admin.select().from(invitations).where(eq(invitations.businessId, A));
        expect(sent.map((i) => i.status).sort()).toEqual(['canceled', 'canceled', 'pending']);
    });

    it('una invitación vencida deja invitar de nuevo', async () => {
        const { id } = await create(invite('ana@example.com'));
        await admin.update(invitations).set({ expiresAt: new Date(Date.now() - HOUR) });
        expect((await request('GET', `/${id}`)).body.user).toBeNull();
        expect((await request('PATCH', `/${id}`, invite('ana@example.com'))).body.user.status).toBe('invited');
    });

    it('si falla el email, lo guardado queda', async () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.mocked(sendEmail).mockRejectedValueOnce(new Error('sin servicio'));
        expect((await create(invite('ana@example.com'))).user.status).toBe('invited');
        expect(log).toHaveBeenCalled();
        log.mockRestore();
    });

    it('al aceptar queda vinculada; con su sesión no ve nada, y si la quitan se puede volver a invitar', async () => {
        const app = createApp();
        const { id } = await create(invite('ana@example.com'));
        const invitationId = vi.mocked(sendEmail).mock.lastCall![0].text.match(/invitacion\/(\S+)/)![1];

        const account = { email: 'ana@example.com', password: 'una-clave-larga' };
        await send(app, 'POST', '/api/auth/sign-up/email', { name: 'Ana', ...account });
        await admin.update(users).set({ emailVerified: true }).where(eq(users.email, account.email));
        const { cookies } = await send(app, 'POST', '/api/auth/sign-in/email', account);
        const cookie = cookies.map((c) => c.split(';')[0]).join('; ');
        expect((await send(app, 'POST', '/api/auth/organization/accept-invitation', { invitationId }, cookie)).status).toBe(200);

        expect((await request('GET', `/${id}`)).body.user).toEqual({ status: 'active', email: account.email, isMe: false });
        expect(await request('PATCH', `/${id}`, invite('otra@example.com'))).toEqual({ status: 409, body: { code: 'already_has_user' } });
        expect(await send(app, 'GET', '/professionals', undefined, cookie)).toMatchObject({ status: 403, body: { code: 'owner_only' } });

        await admin.delete(memberships).where(eq(memberships.role, 'professional'));
        expect((await request('GET', `/${id}`)).body.user).toBeNull();
        expect((await request('PATCH', `/${id}`, invite(account.email))).body.user.status).toBe('invited');
    });
});

describe('permisos y validación', () => {
    const id = crypto.randomUUID();
    const reads = [['GET', ''], ['GET', '/summary'], ['GET', `/${id}`]] as const;
    const writes = [
        ['POST', '', ana],
        ['PATCH', `/${id}`, { name: 'X' }],
        ['POST', `/${id}/time-off`, { startAt: fromNow(1), endAt: fromNow(2), reason: null }],
        ['DELETE', `/${id}/time-off/${id}`],
        ['PUT', `/${id}/photo`, {}],
        ['DELETE', `/${id}/photo`],
    ] as const;

    it.each([...reads, ...writes])('una profesional no puede: %s %s', async (method, path, body?: object) => {
        expect(await request(method, path, body, { role: 'professional' })).toEqual({ status: 403, body: { code: 'owner_only' } });
    });

    it.each(writes)('con el plan vencido no se escribe: %s %s', async (method, path, body?: object) => {
        expect(await request(method, path, body, { access: access({ readOnly: true }) })).toEqual({ status: 403, body: { code: 'read_only' } });
    });

    it('con el plan vencido se puede consultar', async () => {
        expect((await request('GET', '', undefined, { access: access({ readOnly: true }) })).status).toBe(200);
    });

    it.each([
        ['GET', '?weekdays=8', undefined],
        ['GET', '?weekdays=lunes', undefined],
        ['GET', '?status=otro', undefined],
        ['GET', '?sort=price', undefined],
        ['GET', '/no-es-un-id', undefined],
        ['POST', '', undefined],
        ['POST', '', { ...ana, name: ' ' }],
        ['POST', '', { ...ana, commissionPct: 101 }],
        ['POST', '', { ...ana, schedule: [slot(1), slot(1, '12:00', '15:00')] }],
        ['POST', '', { ...ana, ...invite('no-es-un-email') }],
        ['PATCH', `/${id}`, { schedule: [slot(8)] }],
        ['POST', `/${id}/time-off`, { startAt: fromNow(2), endAt: fromNow(1), reason: null }],
        ['DELETE', `/${id}/time-off/x`, undefined],
    ])('datos inválidos dan 400: %s %s %o', async (method, path, body) => {
        expect(await request(method, path, body)).toMatchObject({ status: 400, body: { code: 'bad_request' } });
    });

    it('sin sesión, 401', async () => {
        expect((await send(createApp(), 'GET', '/professionals')).status).toBe(401);
    });
});
