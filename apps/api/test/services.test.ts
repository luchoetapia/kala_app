import type { AddressInfo } from 'node:net';

import { eq, inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import express from 'express';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';

import { createApp } from '../src/app.js';
import type { Ctx } from '../src/business/context.js';
import { Service } from '../src/businessServices/Service.js';
import { findService, listServices, saveService } from '../src/businessServices/serviceRepository.js';
import { pool } from '../src/db/client.js';
import { businesses } from '../src/db/schema/auth.js';
import { services } from '../src/db/schema/services.js';
import { withBusiness } from '../src/db/withBusiness.js';
import { handleErrors } from '../src/handleErrors.js';
import { servicesRouter } from '../src/routes/services.js';

const adminPool = new Pool({ connectionString: inject('testAdminUrl') });
const admin = drizzle(adminPool);

const A = 'services-a';
const B = 'services-b';
const C = 'services-c';
const D = 'services-d';
const firstPage = { page: 1, pageSize: 20, search: '', sort: 'name' } as const;
const values = {
    name: 'Corte',
    description: 'Con lavado',
    category: 'Pelo',
    durationMinutes: 45,
    price: 15000.5,
    isActive: true,
    isBookableOnline: false,
};

beforeAll(async () => {
    await admin.insert(businesses).values([A, B, C, D].map((id) => ({ id, name: id, slug: id, createdAt: new Date() })));
});

afterAll(async () => {
    await admin.delete(businesses).where(inArray(businesses.id, [A, B, C, D]));
    await adminPool.end();
    await pool.end();
});

describe('Service', () => {
    it('edita solo lo que cambia y conserva el id', () => {
        const service = Service.create({ ...values, name: ' Corte ', isActive: false });
        expect(service).toMatchObject({ ...values, isActive: false });
        expect(service.edit({ price: null })).toEqual({ ...service, price: null });
    });

    it.each([
        ['nombre vacío', { name: ' ' }],
        ['duración en cero', { durationMinutes: 0 }],
        ['duración con decimales', { durationMinutes: 30.5 }],
        ['precio negativo', { price: -1 }],
        ['precio con más de dos decimales', { price: 10.123 }],
    ])('rechaza: %s', (_, change) => {
        expect(() => Service.create({ ...values, ...change })).toThrow();
        expect(() => Service.create(values).edit(change)).toThrow();
    });
});

describe('serviceRepository', () => {
    it('guarda, edita y lista los servicios del negocio, sin mostrarlos a otro', async () => {
        const service = Service.create(values);
        await withBusiness(A, (tx) => saveService(tx, A, service));
        expect(await withBusiness(A, (tx) => findService(tx, service.id))).toEqual(service);

        const edited = service.edit({ price: null, isActive: false });
        await withBusiness(A, (tx) => saveService(tx, A, edited));
        expect(await withBusiness(A, (tx) => listServices(tx, firstPage))).toEqual({ items: [edited], total: 1 });

        expect(await withBusiness(B, (tx) => listServices(tx, firstPage))).toEqual({ items: [], total: 0 });
        expect(await withBusiness(B, (tx) => findService(tx, service.id))).toBeNull();
    });

    it('no deja guardar en otro negocio ni borrar', async () => {
        const forbidden = expect.objectContaining({ cause: expect.objectContaining({ code: '42501' }) });
        const service = Service.create(values);
        await expect(withBusiness(A, (tx) => saveService(tx, B, service))).rejects.toEqual(forbidden);
        await expect(
            withBusiness(A, (tx) => tx.delete(services).where(eq(services.id, service.id))),
        ).rejects.toEqual(forbidden);
    });
});

describe('/services', () => {
    async function request(ctx: Partial<Ctx>, method: string, path = '', body?: object) {
        const app = express();
        app.use(express.json());
        app.use((_req, res, next) => {
            res.locals.ctx = { businessId: C, role: 'owner', access: { readOnly: false }, ...ctx } as Ctx;
            next();
        });
        app.use('/services', servicesRouter);
        app.use(handleErrors);
        const server = app.listen(0);
        try {
            const res = await fetch(`http://localhost:${(server.address() as AddressInfo).port}/services${path}`, {
                method,
                headers: { 'content-type': 'application/json' },
                body: body && JSON.stringify(body),
            });
            return { status: res.status, body: await res.json() };
        } finally {
            server.close();
        }
    }

    it('la dueña crea y edita; la lista sale ordenada y por páginas', async () => {
        const ids: string[] = [];
        for (const name of ['C', 'A', 'B', 'B']) {
            const res = await request({}, 'POST', '', { ...values, name });
            expect(res.status).toBe(201);
            ids.push(res.body.id);
        }
        const first = await request({}, 'GET', '?page=1&pageSize=3');
        const second = await request({}, 'GET', '?page=2&pageSize=3');
        expect(first.body.total).toBe(4);
        expect(first.body.items.map((s: Service) => s.name)).toEqual(['A', 'B', 'B']);
        expect(second.body.items).toEqual([{ ...values, name: 'C', id: ids[0] }]);
        expect(new Set([...first.body.items, ...second.body.items].map((s) => s.id))).toEqual(new Set(ids));

        expect(await request({}, 'PATCH', `/${ids[0]}`, { price: null })).toEqual({
            status: 200,
            body: { ...values, name: 'C', id: ids[0], price: null },
        });
        expect(await request({ businessId: B }, 'PATCH', `/${ids[0]}`, { price: 1 })).toEqual({
            status: 404,
            body: { code: 'not_found' },
        });
    });

    it('busca en nombre y descripción, y ordena por nombre o precio', async () => {
        const list = async (query: string) => {
            const { body } = await request({ businessId: D }, 'GET', query);
            return [body.total, ...body.items.map((s: Service) => s.name)];
        };
        for (const [name, price, description, category] of [
            ['Ácido', 300, null, 'Uñas'],
            ['balayage', null, 'Dura 50% más', 'Color'],
            ['Zócalo', 100, 'Color sin AMONÍACO', 'Color'],
            ['Corte', 200, null, null],
        ] as const) {
            await request({ businessId: D }, 'POST', '', { ...values, name, price, description, category });
        }
        expect(await list('')).toEqual([4, 'Ácido', 'balayage', 'Corte', 'Zócalo']);
        expect(await list('?sort=-name')).toEqual([4, 'Zócalo', 'Corte', 'balayage', 'Ácido']);
        expect(await list('?sort=price')).toEqual([4, 'Zócalo', 'Corte', 'Ácido', 'balayage']);
        expect(await list('?sort=-price')).toEqual([4, 'Ácido', 'Corte', 'Zócalo', 'balayage']);
        expect(await list('?search=amoniaco')).toEqual([1, 'Zócalo']);
        expect(await list('?search=ACIDO&pageSize=1')).toEqual([1, 'Ácido']);
        expect(await list('?search=%25')).toEqual([1, 'balayage']);
        expect(await list('?search=nada')).toEqual([0]);

        expect((await request({ businessId: D }, 'GET', '/categories')).body).toEqual(['Color', 'Uñas']);
    });

    it('trae uno solo, también a una profesional, pero no el de otro negocio', async () => {
        const { body: service } = await request({}, 'POST', '', values);
        expect(await request({ role: 'professional' }, 'GET', `/${service.id}`)).toEqual({ status: 200, body: service });
        expect(await request({ businessId: B }, 'GET', `/${service.id}`)).toEqual({
            status: 404,
            body: { code: 'not_found' },
        });
    });

    it('una profesional los ve, pero no los cambia; un plan vencido tampoco', async () => {
        const id = crypto.randomUUID();
        const expired = { access: { readOnly: true } as Ctx['access'] };
        for (const [ctx, code] of [[{ role: 'professional' }, 'owner_only'], [expired, 'read_only']] as const) {
            expect((await request(ctx, 'GET')).status).toBe(200);
            expect(await request(ctx, 'POST', '', values)).toEqual({ status: 403, body: { code } });
            expect(await request(ctx, 'PATCH', `/${id}`, { price: 1 })).toEqual({ status: 403, body: { code } });
        }
    });

    it.each([
        ['GET', '?page=0', undefined],
        ['GET', '?pageSize=101', undefined],
        ['GET', '?page=x', undefined],
        ['GET', '?sort=category', undefined],
        ['GET', '/no-es-un-id', undefined],
        ['POST', '', { name: 'Corte' }],
        ['PATCH', '/no-es-un-id', { price: 1 }],
    ])('datos inválidos dan 400: %s %s', async (method, path, body) => {
        expect(await request({}, method, path, body)).toMatchObject({ status: 400, body: { code: 'bad_request' } });
    });

    it('sin sesión, 401', async () => {
        const server = createApp().listen(0);
        const res = await fetch(`http://localhost:${(server.address() as AddressInfo).port}/services`);
        server.close();
        expect(res.status).toBe(401);
    });
});
