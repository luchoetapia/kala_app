import { inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';

import type { Ctx } from '../src/business/context.js';
import { pool } from '../src/db/client.js';
import { businesses } from '../src/db/schema/auth.js';
import { clients } from '../src/db/schema/clients.js';
import { customFieldsRouter } from '../src/routes/customFields.js';
import { requestAs } from './requestAs.js';

const adminPool = new Pool({ connectionString: inject('testAdminUrl') });
const admin = drizzle(adminPool);

const A = 'fields-a';
const B = 'fields-b';
const NOT_FOUND = { status: 404, body: { code: 'not_found' } };
const IN_USE = { status: 409, body: { code: 'field_in_use' } };
const text = { label: 'Instagram', type: 'text', options: [], unit: null, isSensitive: false, isActive: true };
const [LATEX, GEL, ACETONA] = ['Látex', 'Gel', 'Acetona'].map((label) => ({ id: crypto.randomUUID(), label }));
const allergies = { ...text, label: 'Alergias', type: 'multiple_choice', options: [LATEX, GEL, ACETONA], isSensitive: true };

const request = (method: string, path = '/', body?: object, ctx: Partial<Ctx> = {}) =>
    requestAs({ businessId: A, ...ctx }, customFieldsRouter, method, path, body);
const create = async (values: object) => (await request('POST', '/', values)).body;
const labels = async () => (await request('GET')).body.map((field: { label: string }) => field.label);
const addClient = (customValues: Record<string, string | string[]>) =>
    admin.insert(clients).values({
        businessId: A, id: crypto.randomUUID(), name: 'Ana', customValues, acceptsReminders: false, isArchived: false,
    });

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

describe('/custom-fields', () => {
    it('los agrega al final y los reordena, sin mostrarlos a otro negocio', async () => {
        const [a, b, c] = [await create({ ...text, label: 'A' }), await create({ ...text, label: 'B' }), await create(allergies)];
        expect(c).toEqual({ ...allergies, id: c.id });
        expect(await labels()).toEqual(['A', 'B', 'Alergias']);

        expect((await request('PUT', '/order', { ids: [c.id, a.id, b.id] })).status).toBe(204);
        await create({ ...text, label: 'Último' });
        expect(await labels()).toEqual(['Alergias', 'A', 'B', 'Último']);

        const other = { businessId: B };
        await request('PUT', '/order', { ids: [a.id, c.id] }, other);
        expect(await labels()).toEqual(['Alergias', 'A', 'B', 'Último']);
        expect((await request('GET', '/', undefined, other)).body).toEqual([]);
        expect(await request('PATCH', `/${a.id}`, { label: 'X' }, other)).toEqual(NOT_FOUND);
        expect(await request('DELETE', `/${a.id}`, undefined, other)).toEqual(NOT_FOUND);
        expect(await request('GET', `/${a.id}/usage`, undefined, other)).toEqual(NOT_FOUND);
    });

    it('sin datos cargados se puede cambiar del todo y borrar', async () => {
        const field = await create(allergies);
        await addClient({});
        expect((await request('GET', `/${field.id}/usage`)).body).toEqual({ isUsed: false, usedOptionIds: [] });
        expect((await request('PATCH', `/${field.id}`, { type: 'text', options: [] })).body).toMatchObject({ type: 'text' });
        expect((await request('DELETE', `/${field.id}`)).status).toBe(204);
        expect(await labels()).toEqual([]);
    });

    it.each([
        ['varias', 'multiple_choice', [LATEX!.id, GEL!.id]],
        ['una', 'single_choice', LATEX!.id],
    ])('con datos cargados protege lo elegido: %s', async (_, type, value) => {
        const field = await create({ ...allergies, type });
        await addClient({});
        await addClient({ [field.id]: value });
        const usedOptionIds = [value].flat();
        expect((await request('GET', `/${field.id}/usage`)).body).toEqual({ isUsed: true, usedOptionIds });

        expect(await request('DELETE', `/${field.id}`)).toEqual(IN_USE);
        expect(await request('PATCH', `/${field.id}`, { type: 'text', options: [] })).toEqual(IN_USE);
        expect(await request('PATCH', `/${field.id}`, { options: [GEL, ACETONA] })).toEqual(IN_USE);

        const options = [{ ...LATEX!, label: 'Guantes de látex' }, GEL];
        expect(await request('PATCH', `/${field.id}`, { options, isActive: false })).toEqual({
            status: 200,
            body: { ...field, options, isActive: false },
        });
    });

    it('una profesional los ve, pero no los cambia; desactivada, tampoco los ve', async () => {
        const { id } = await create(text);
        const professional = { role: 'professional' } as const;
        const forbidden = { status: 403, body: { code: 'owner_only' } };
        expect((await request('GET', '/', undefined, professional)).body).toHaveLength(1);
        for (const [method, path, body] of [
            ['POST', '/', text],
            ['PATCH', `/${id}`, { label: 'X' }],
            ['PUT', '/order', { ids: [id] }],
            ['DELETE', `/${id}`, undefined],
            ['GET', `/${id}/usage`, undefined],
        ] as const) {
            expect(await request(method, path, body, professional)).toEqual(forbidden);
        }
        expect(await request('GET', '/', undefined, { ...professional, isDeactivated: true })).toEqual({
            status: 403,
            body: { code: 'professional_inactive' },
        });
    });

    it('datos inválidos dan 400', async () => {
        for (const [method, path, body] of [
            ['POST', '/', { label: 'Sin tipo' }],
            ['PATCH', '/no-es-un-id', { label: 'X' }],
            ['PUT', '/order', { ids: ['x'] }],
        ] as const) {
            expect(await request(method, path, body)).toMatchObject({ status: 400, body: { code: 'bad_request' } });
        }
    });
});
