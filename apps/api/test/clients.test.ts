import type { AddressInfo } from 'node:net';

import type { CustomFieldValues } from '@kala_app/shared';
import { inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';

import { createApp } from '../src/app.js';
import type { Ctx } from '../src/business/context.js';
import { pool } from '../src/db/client.js';
import { appointments } from '../src/db/schema/appointments.js';
import { businesses } from '../src/db/schema/auth.js';
import { clientsRouter } from '../src/routes/clients.js';
import { customFieldsRouter } from '../src/routes/customFields.js';
import { requestAs } from './requestAs.js';

const adminPool = new Pool({ connectionString: inject('testAdminUrl') });
const admin = drizzle(adminPool);

const A = 'clients-a';
const B = 'clients-b';
const NOT_FOUND = { status: 404, body: { code: 'not_found' } };
const forbidden = (code: string) => ({ status: 403, body: { code } });
const professional = { role: 'professional' } as const;
const ana = {
    name: 'Ana Quiroga',
    phone: '11 5555-0101',
    email: 'ana@correo.example',
    birthDay: 14,
    birthMonth: 3,
    notes: 'Prefiere la mañana',
    acceptsReminders: true,
};
const textField = { label: 'Instagram', type: 'text', options: [], unit: null, isSensitive: false, isActive: true } as const;

const request = (method: string, path = '/', body?: object, ctx: Partial<Ctx> = {}) =>
    requestAs({ businessId: A, ...ctx }, clientsRouter, method, path, body);
async function create(values: object = {}, ctx: Partial<Ctx> = {}) {
    const res = await request('POST', '/', { ...ana, ...values }, ctx);
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body;
}
const fields = (method: string, path: string, body: object) =>
    requestAs({ businessId: A }, customFieldsRouter, method, path, body);
const createField = async (values: Partial<CustomFieldValues> = {}): Promise<string> =>
    (await fields('POST', '/', { ...textField, ...values })).body.id;

const clean = () => admin.delete(businesses).where(inArray(businesses.id, [A, B]));
beforeEach(async () => {
    await clean();
    await admin.insert(businesses).values([A, B].map((id) => ({ id, name: id, slug: id, createdAt: new Date() })));
});
afterAll(async () => {
    await clean();
    await adminPool.end();
    await pool.end();
});

describe('alta, edición y borrado', () => {
    it('guarda el teléfono como lo usa WhatsApp y edita solo lo que llega', async () => {
        const created = await create({ name: ' Ana Quiroga ', email: 'ANA@correo.example' });
        expect(created).toEqual({ ...ana, id: created.id, phone: '+5491155550101', isArchived: false, customValues: {} });
        expect(await request('GET', `/${created.id}`)).toEqual({ status: 200, body: created });

        const edited = { ...created, notes: null, birthDay: null, birthMonth: null };
        expect((await request('PATCH', `/${created.id}`, { notes: null, birthDay: null, birthMonth: null })).body).toEqual(edited);
        expect((await request('GET', `/${created.id}`)).body).toEqual(edited);
    });

    it('otro negocio no lo ve, no lo cambia ni lo borra', async () => {
        const { id } = await create();
        const other = { businessId: B };
        expect((await request('GET', '/', undefined, other)).body).toEqual({ items: [], total: 0 });
        expect(await request('GET', `/${id}`, undefined, other)).toEqual(NOT_FOUND);
        expect(await request('PATCH', `/${id}`, { name: 'X' }, other)).toEqual(NOT_FOUND);
        expect(await request('DELETE', `/${id}`, undefined, other)).toEqual(NOT_FOUND);
        expect((await request('GET', `/${id}`)).status).toBe(200);
    });

    it('la dueña lo borra', async () => {
        const { id } = await create();
        expect((await request('DELETE', `/${id}`)).status).toBe(204);
        expect(await request('GET', `/${id}`)).toEqual(NOT_FOUND);
    });

    it('no borra a quien tiene turnos, aunque estén cancelados', async () => {
        const { id } = await create();
        await admin.insert(appointments).values({
            businessId: A,
            id: crypto.randomUUID(),
            clientId: id,
            startAt: new Date('2027-01-04T12:00:00Z'),
            endAt: new Date('2027-01-04T13:00:00Z'),
            status: 'cancelled',
            source: 'panel',
        });
        expect(await request('DELETE', `/${id}`)).toEqual({ status: 409, body: { code: 'client_has_history' } });
        expect((await request('GET', `/${id}`)).status).toBe(200);
    });

    it.each([
        ['nombre vacío', { name: ' ' }],
        ['teléfono incompleto', { phone: '5555' }],
        ['email inválido', { email: 'ana@' }],
        ['día sin mes', { birthDay: 5, birthMonth: null }],
        ['campo propio que no existe', { customValues: { [crypto.randomUUID()]: 'x' } }],
    ])('rechaza: %s', async (_, values) => {
        const { id } = await create();
        expect(await request('POST', '/', { ...ana, ...values })).toMatchObject({ status: 400, body: { code: 'bad_request' } });
        expect(await request('PATCH', `/${id}`, values)).toMatchObject({ status: 400, body: { code: 'bad_request' } });
    });
});

describe('campos propios', () => {
    it('guarda solo los que llegan y conserva los desactivados', async () => {
        const [instagram, lamp] = [await createField(), await createField({ label: 'Usa lámpara', type: 'boolean' })];
        const { id, customValues } = await create({ customValues: { [instagram]: '@ana', [lamp]: false } });
        expect(customValues).toEqual({ [instagram]: '@ana', [lamp]: false });

        await fields('PATCH', `/${instagram}`, { isActive: false });
        const save = async (values: object) => (await request('PATCH', `/${id}`, { customValues: values })).body.customValues;
        expect(await save({ [lamp]: true })).toEqual({ [instagram]: '@ana', [lamp]: true });
        expect(await save({ [lamp]: null })).toEqual({ [instagram]: '@ana' });
        expect((await request('PATCH', `/${id}`, { customValues: { [instagram]: 'x' } })).status).toBe(400);
    });

    it('dos personas a la vez no se pisan', async () => {
        const ids = await Promise.all(Array.from({ length: 5 }, (_, i) => createField({ label: `Campo ${i}` })));
        const { id } = await create();
        await Promise.all(ids.map((fieldId) => request('PATCH', `/${id}`, { customValues: { [fieldId]: 'x' } })));
        expect((await request('GET', `/${id}`)).body.customValues).toEqual(Object.fromEntries(ids.map((fieldId) => [fieldId, 'x'])));
    });
});

describe('listado', () => {
    const names = async (query = '') => {
        const { body } = await request('GET', `/${query}`);
        return [body.total, ...body.items.map(({ name }: { name: string }) => name)];
    };
    const search = (text: string) => names(`?search=${encodeURIComponent(text)}`);

    beforeEach(async () => {
        await create({ name: 'Zoe 50%', phone: '+598 94 555 010' });
        await create({ name: 'Ibáñez Carolina', phone: null });
        await create({ name: 'ana', phone: '11 5555-0101' });
        const { id } = await create({ name: 'Micaela', phone: '0351 15 555-0101' });
        await request('PATCH', `/${id}`, { isArchived: true });
    });

    it('ordena, filtra por estado y pagina', async () => {
        expect(await names()).toEqual([3, 'ana', 'Ibáñez Carolina', 'Zoe 50%']);
        expect(await names('?sort=-name')).toEqual([3, 'Zoe 50%', 'Ibáñez Carolina', 'ana']);
        expect(await names('?sort=recent&status=all')).toEqual([4, 'Micaela', 'ana', 'Ibáñez Carolina', 'Zoe 50%']);
        expect(await names('?status=archived')).toEqual([1, 'Micaela']);
        expect(await names('?pageSize=2&page=2')).toEqual([3, 'Zoe 50%']);
    });

    it('busca por nombre o teléfono', async () => {
        expect(await search('ibanez')).toEqual([1, 'Ibáñez Carolina']);
        expect(await search('11 5555-01')).toEqual([1, 'ana']);
        expect(await search('011 15 5555-0101')).toEqual([1, 'ana']);
        expect(await search('+598 94')).toEqual([1, 'Zoe 50%']);
        expect(await search('%')).toEqual([1, 'Zoe 50%']);
        expect(await search('_')).toEqual([0]);
        expect(await search('-')).toEqual([0]);
        expect(await names('?status=all&search=3515550101')).toEqual([1, 'Micaela']);
    });
});

describe('permisos', () => {
    it('una profesional ve y edita a todos, pero no archiva ni borra', async () => {
        const { id } = await create({}, professional);
        expect((await request('GET', '/', undefined, professional)).body.total).toBe(1);
        expect((await request('PATCH', `/${id}`, { name: 'Ana', isArchived: false }, professional)).status).toBe(200);
        expect(await request('PATCH', `/${id}`, { isArchived: true }, professional)).toEqual(forbidden('owner_only'));
        expect(await request('DELETE', `/${id}`, undefined, professional)).toEqual(forbidden('owner_only'));
        expect((await request('GET', `/${id}`)).body.isArchived).toBe(false);
    });

    it('desactivada no ve a ninguno', async () => {
        const { id } = await create();
        const inactive = { ...professional, isDeactivated: true };
        for (const [method, path] of [['GET', '/'], ['GET', `/${id}`], ['POST', '/'], ['PATCH', `/${id}`]] as const) {
            expect(await request(method, path, method === 'GET' ? undefined : ana, inactive)).toEqual(forbidden('professional_inactive'));
        }
    });

    it('con el plan vencido se consulta, pero no se guarda', async () => {
        const { id } = await create();
        const expired = { access: { readOnly: true } as Ctx['access'] };
        expect((await request('GET', '/', undefined, expired)).body.total).toBe(1);
        for (const [method, path] of [['POST', '/'], ['PATCH', `/${id}`], ['DELETE', `/${id}`]] as const) {
            expect(await request(method, path, ana, expired)).toEqual(forbidden('read_only'));
        }
    });

    it.each(['/clients', '/custom-fields'])('sin sesión, 401: %s', async (path) => {
        const server = createApp().listen(0);
        const res = await fetch(`http://localhost:${(server.address() as AddressInfo).port}${path}`);
        server.close();
        expect(res.status).toBe(401);
    });
});
