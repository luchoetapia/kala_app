import { spawnSync } from 'node:child_process';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import express from 'express';
import { Pool } from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, inject, it, vi } from 'vitest';

import { assertFeature, assertWritable } from '../src/access/assert.js';
import { createApp } from '../src/app.js';
import { addAddon, createBusiness, endAddon, setPlan } from '../src/business/businessService.js';
import { requireBusiness } from '../src/business/requireBusiness.js';
import { addPrice, saveItem } from '../src/catalog/catalogService.js';
import { seedCatalog } from '../src/catalog/seed.js';
import { pool } from '../src/db/client.js';
import { businessAddons, catalogItems, catalogPrices, subscriptions } from '../src/db/schema/access.js';
import { businesses, memberships, users } from '../src/db/schema/auth.js';
import { expenseCategories } from '../src/db/schema/expenses.js';
import { professionals } from '../src/db/schema/professional.js';
import { sendEmail } from '../src/email/sendEmail.js';
import { handleErrors } from '../src/handleErrors.js';
import { publicUrl, removeImage, uploadImage } from '../src/storage/storage.js';

const flags = vi.hoisted(() => ({ openSignup: false }));
vi.mock('../src/email/sendEmail.js', () => ({ sendEmail: vi.fn() }));
vi.mock('../src/storage/storage.js', async (original) => ({
    ...(await original<typeof import('../src/storage/storage.js')>()),
    uploadImage: vi.fn(async (folder: string) => `${folder}/${crypto.randomUUID()}.png`),
    removeImage: vi.fn(),
}));
vi.mock('../src/env.js', async (original) => {
    const { env } = await original<typeof import('../src/env.js')>();
    return { env: { ...env, get OPEN_SIGNUP() { return flags.openSignup; } } };
});

const PANEL = 'http://localhost:5173';
const adminPool = new Pool({ connectionString: inject('testAdminUrl') });
const admin = drizzle(adminPool);
const DAY = 86_400_000;
const ago = (days: number) => new Date(Date.now() - days * DAY);

let server: Server;
let base: string;

beforeAll(async () => {
    // Rutas de prueba con la misma forma que van a tener los módulos.
    const app = express();
    app.use('/probe', requireBusiness);
    app.get('/probe', (_req, res) => void res.json(res.locals.ctx));
    app.post('/probe', (_req, res) => {
        assertWritable(res.locals.ctx);
        res.json({ ok: true });
    });
    app.get('/probe/mcp', (_req, res) => {
        assertFeature(res.locals.ctx, 'mcp');
        res.json({ ok: true });
    });
    app.get('/probe/boom', () => {
        throw new Error('detalle interno');
    });
    app.use(createApp());
    app.use(handleErrors);
    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    base = `http://localhost:${(server.address() as AddressInfo).port}`;
});
beforeEach(() => seedCatalog(admin));
afterEach(async () => {
    flags.openSignup = false;
    vi.mocked(sendEmail).mockClear();
    vi.mocked(uploadImage).mockClear();
    vi.mocked(removeImage).mockClear();
    await admin.delete(businesses);
    await admin.delete(users);
    await admin.delete(catalogPrices);
    await admin.delete(catalogItems);
});
afterAll(async () => {
    server.close();
    await adminPool.end();
    await pool.end();
});

async function http(cookie: string, path: string, body?: object) {
    const res = await fetch(base + path, {
        method: body ? 'POST' : 'GET',
        // Los comandos frenan el proceso varios segundos: una conexión reutilizada ya estaría cerrada.
        headers: { origin: PANEL, cookie, connection: 'close', ...(body && { 'content-type': 'application/json' }) },
        body: body && JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null, cookies: res.headers.getSetCookie() };
}
const org = (cookie: string, path: string, body?: object) => http(cookie, `/api/auth/organization/${path}`, body);

/** Registra, verifica y entra; devuelve su cookie de sesión. */
async function login(name: string) {
    const email = `${name}@example.com`;
    const password = 'una-clave-larga';
    await http('', '/api/auth/sign-up/email', { name, email, password });
    await admin.update(users).set({ emailVerified: true }).where(eq(users.email, email));
    const { cookies } = await http('', '/api/auth/sign-in/email', { email, password });
    return cookies.map((c) => c.split(';')[0]).join('; ');
}
const newBusiness = (slug: string, ownerEmail = 'bel@example.com', extra = {}) =>
    createBusiness(admin, { ownerEmail, name: slug, slug, planKey: 'esencial', fullAccessUntil: null, ...extra });

async function join(owner: string, businessId: string, name: string) {
    await org(owner, 'invite-member', { organizationId: businessId, email: `${name}@example.com`, role: 'professional' });
    const invitationId = vi.mocked(sendEmail).mock.lastCall![0].text.match(/invitacion\/(\S+)/)![1];
    const cookie = await login(name);
    expect((await org(cookie, 'accept-invitation', { invitationId })).status).toBe(200);
    return cookie;
}

describe('negocio activo', () => {
    it('sin sesión, 401; sin negocio, lista vacía y 403', async () => {
        expect(await http('', '/me')).toMatchObject({ status: 401, body: { code: 'unauthenticated' } });
        expect((await http('', '/probe')).status).toBe(401);

        const cookie = await login('bel');
        expect((await http(cookie, '/me')).body).toMatchObject({ businesses: [], active: null });
        expect(await http(cookie, '/probe')).toMatchObject({ status: 403, body: { code: 'no_business' } });
    });

    it('arranca en el primer negocio y se puede cambiar', async () => {
        const cookie = await login('bel');
        const first = await newBusiness('primero');
        const second = await newBusiness('segundo', undefined, { planKey: 'pro' });

        const me = (await http(cookie, '/me')).body;
        expect(me.user.email).toBe('bel@example.com');
        expect(me.businesses[0].timezone).toBe('America/Argentina/Buenos_Aires');
        expect(me.businesses.map((b: { slug: string }) => b.slug)).toEqual(['primero', 'segundo']);
        expect(me.active).toMatchObject({ businessId: first.id, role: 'owner', access: { readOnly: false, limits: { professionals: 2 } } });

        await org(cookie, 'set-active', { organizationId: second.id });
        expect((await http(cookie, '/me')).body.active).toMatchObject({ businessId: second.id, access: { limits: { professionals: 5 } } });
    });

    it('no se puede activar un negocio ajeno', async () => {
        await login('bel');
        const { id } = await newBusiness('ajeno');
        const other = await login('ana');
        expect((await org(other, 'set-active', { organizationId: id })).status).toBe(403);
        expect((await http(other, '/me')).body.active).toBeNull();
    });
});

describe('logos', () => {
    const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    async function logo(cookie: string, method: 'PUT' | 'DELETE', kind: string, body: Uint8Array<ArrayBuffer> | undefined = method === 'PUT' ? PNG : undefined) {
        const res = await fetch(`${base}/business/logos/${kind}`, {
            method,
            headers: { origin: PANEL, cookie, connection: 'close', ...(body && { 'content-type': 'image/png' }) },
            body,
        });
        return { status: res.status, body: await res.json() };
    }
    const uploaded = async (call: number) => (await vi.mocked(uploadImage).mock.results[call]!.value) as string;

    it('cada uno se sube, se cambia y se quita sin tocar el otro', async () => {
        const cookie = await login('bel');
        const { id } = await newBusiness('estudio');
        expect((await http(cookie, '/me')).body.businesses[0]).toMatchObject({ logo: null, logoSmall: null });

        expect(await logo(cookie, 'PUT', 'full')).toEqual({ status: 200, body: { logo: publicUrl(await uploaded(0)), logoSmall: null } });
        expect(vi.mocked(uploadImage).mock.calls[0]![0]).toBe(`${id}/logos`);
        await logo(cookie, 'PUT', 'small');
        const changed = await logo(cookie, 'PUT', 'small');
        expect(changed.body).toEqual({ logo: publicUrl(await uploaded(0)), logoSmall: publicUrl(await uploaded(2)) });
        expect((await http(cookie, '/me')).body.businesses[0]).toMatchObject(changed.body);
        expect(vi.mocked(removeImage).mock.calls.flatMap(([path]) => path ?? [])).toEqual([await uploaded(1)]);

        expect((await logo(cookie, 'DELETE', 'full')).body).toEqual({ logo: null, logoSmall: publicUrl(await uploaded(2)) });
        expect(vi.mocked(removeImage)).toHaveBeenLastCalledWith(await uploaded(0), 'public');
    });

    it('solo cambia el del negocio activo', async () => {
        const cookie = await login('bel');
        await newBusiness('primero');
        const second = await newBusiness('segundo');
        await org(cookie, 'set-active', { organizationId: second.id });
        await logo(cookie, 'PUT', 'full');
        const rows = await admin.select({ slug: businesses.slug, logo: businesses.logo }).from(businesses).orderBy(businesses.slug);
        expect(rows).toEqual([{ slug: 'primero', logo: null }, { slug: 'segundo', logo: await uploaded(0) }]);
    });

    it('solo la dueña, con el plan al día y con una imagen de verdad', async () => {
        expect((await logo('', 'PUT', 'full')).status).toBe(401);
        const owner = await login('bel');
        const { id } = await newBusiness('estudio');
        const ana = await join(owner, id, 'ana');
        for (const method of ['PUT', 'DELETE'] as const) {
            expect(await logo(ana, method, 'full')).toEqual({ status: 403, body: { code: 'owner_only' } });
        }
        expect(await logo(owner, 'PUT', 'otro')).toMatchObject({ status: 400, body: { code: 'bad_request' } });
        expect(await logo(owner, 'PUT', 'full', new Uint8Array([1, 2, 3]))).toMatchObject({ status: 400, body: { code: 'bad_request' } });

        await setPlan(admin, { slug: 'estudio', planKey: 'esencial', fullAccessUntil: ago(1) });
        expect(await logo(owner, 'PUT', 'full')).toEqual({ status: 403, body: { code: 'read_only' } });
        expect(vi.mocked(uploadImage)).not.toHaveBeenCalled();
    });

    it('la ruta no se puede escribir desde Better Auth: al cambiarla se borraría el archivo de otro', async () => {
        flags.openSignup = true;
        const cookie = await login('bel');
        const path = 'otro-negocio/logos/x.png';
        expect(await org(cookie, 'create', { name: 'Estudio', industries: [], logo: path })).toMatchObject({ status: 400, body: { code: 'INVALID_BUSINESS' } });
        const { body: created } = await org(cookie, 'create', { name: 'Estudio', industries: [] });
        expect(await org(cookie, 'update', { organizationId: created.id, data: { logo: path } })).toMatchObject({
            status: 400,
            body: { code: 'INVALID_BUSINESS' },
        });
        await org(cookie, 'update', { organizationId: created.id, data: { name: 'Estudio', logoSmall: path } });
        const [saved] = await admin.select().from(businesses);
        expect(saved).toMatchObject({ logo: null, logoSmall: null });
    });
});

describe('equipo', () => {
    it('quien fue quitada pierde el acceso en el siguiente pedido', async () => {
        const owner = await login('bel');
        const { id } = await newBusiness('estudio');
        const ana = await join(owner, id, 'ana');
        expect((await http(ana, '/probe')).body).toMatchObject({ businessId: id, role: 'professional' });

        await org(owner, 'remove-member', { organizationId: id, memberIdOrEmail: 'ana@example.com' });
        expect(await http(ana, '/probe')).toMatchObject({ status: 403, body: { code: 'no_business' } });
        expect((await http(ana, '/me')).body).toMatchObject({ businesses: [], active: null });
    });

    it('desactivada, una profesional sigue entrando pero en solo lectura; a la dueña no le aplica', async () => {
        const owner = await login('bel');
        const { id } = await newBusiness('estudio');
        const ana = await join(owner, id, 'ana');
        const people = await admin.select().from(users);
        await admin.insert(professionals).values(
            people.map((user) => ({ businessId: id, id: crypto.randomUUID(), userId: user.id, name: user.name, isActive: false })),
        );
        expect((await http(ana, '/probe')).status).toBe(200);
        expect(await http(ana, '/probe', {})).toMatchObject({ status: 403, body: { code: 'professional_inactive' } });
        expect((await http(ana, '/me')).body.active).toMatchObject({ isDeactivated: true, access: { readOnly: true } });
        expect((await http(owner, '/probe', {})).status).toBe(200);
        expect((await http(owner, '/me')).body.active).toMatchObject({ isDeactivated: false, access: { readOnly: false } });

        await admin.update(professionals).set({ isActive: true });
        expect((await http(ana, '/probe', {})).status).toBe(200);
    });

    it('una profesional no gestiona el negocio ni el equipo', async () => {
        const owner = await login('bel');
        const { id } = await newBusiness('estudio');
        const ana = await join(owner, id, 'ana');
        const attempts = [
            await org(ana, 'invite-member', { organizationId: id, email: 'x@example.com', role: 'professional' }),
            await org(ana, 'update', { organizationId: id, data: { name: 'Mío' } }),
            await org(ana, 'remove-member', { organizationId: id, memberIdOrEmail: 'bel@example.com' }),
        ];
        const [member] = await admin.select().from(memberships).where(eq(memberships.role, 'professional'));
        attempts.push(await org(ana, 'update-member-role', { organizationId: id, memberId: member!.id, role: 'owner' }));
        for (const { status } of attempts) expect(status).toBeGreaterThanOrEqual(400);
        expect(await admin.select().from(memberships).where(eq(memberships.role, 'owner'))).toHaveLength(1);
    });

    it('una invitación solo la acepta el email invitado', async () => {
        const owner = await login('bel');
        const { id } = await newBusiness('estudio');
        await org(owner, 'invite-member', { organizationId: id, email: 'ana@example.com', role: 'professional' });
        const invitationId = vi.mocked(sendEmail).mock.lastCall![0].text.match(/invitacion\/(\S+)/)![1];
        const intruder = await login('eva');
        expect((await org(intruder, 'accept-invitation', { invitationId })).status).toBe(403);
    });

    it('la única dueña no puede irse, y nadie borra el negocio', async () => {
        const owner = await login('bel');
        const { id } = await newBusiness('estudio');
        expect((await org(owner, 'leave', { organizationId: id })).status).toBe(400);
        expect((await org(owner, 'delete', { organizationId: id })).status).toBeGreaterThanOrEqual(400);
        expect(await admin.select().from(businesses)).toHaveLength(1);
    });
});

describe('crear negocios por la API', () => {
    const data = { name: 'Nuevo', slug: 'nuevo', industries: [] };

    it('con el registro cerrado no se puede, ni pasando el id de otra persona', async () => {
        const cookie = await login('bel');
        expect((await org(cookie, 'create', data)).status).toBe(403);
        const [bel] = await admin.select().from(users);
        expect((await org('', 'create', { ...data, userId: bel!.id })).status).toBe(401);
        expect(await admin.select().from(businesses)).toEqual([]);
    });

    it('con el registro abierto nace en Esencial con 14 días de prueba', async () => {
        flags.openSignup = true;
        const cookie = await login('bel');
        expect((await org(cookie, 'create', data)).status).toBe(200);
        const { active } = (await http(cookie, '/me')).body;
        expect(active).toMatchObject({
            role: 'owner',
            plan: { key: 'esencial', isTrial: true },
            access: { readOnly: false, features: [], limits: { professionals: 2 } },
        });
        const days = (new Date(active.plan.fullAccessUntil).getTime() - Date.now()) / DAY;
        expect(days).toBeGreaterThan(13.9);
        expect(days).toBeLessThanOrEqual(14);

        await admin.update(subscriptions).set({ fullAccessUntil: ago(0) });
        expect(await http(cookie, '/probe', {})).toMatchObject({ status: 403, body: { code: 'read_only' } });
    });

    it('por registro o por comando, nace con sus categorías de gasto', async () => {
        flags.openSignup = true;
        await org(await login('bel'), 'create', data);
        await login('ana');
        await newBusiness('por-comando', 'ana@example.com');
        for (const { id } of await admin.select().from(businesses)) {
            const categories = await admin
                .select()
                .from(expenseCategories)
                .where(eq(expenseCategories.businessId, id))
                .orderBy(expenseCategories.position);
            expect(categories.map(({ name }) => name)).toEqual([
                'Alquiler',
                'Servicios (luz, gas, internet)',
                'Sueldos',
                'Insumos',
                'Herramientas',
                'Otros',
            ]);
            expect(categories.filter(({ isSystem }) => isSystem).map(({ name }) => name)).toEqual(['Insumos']);
        }
    });

    it('al contratar deja de ser prueba', async () => {
        flags.openSignup = true;
        await addPrice(admin, { itemKey: 'esencial', amount: 100, validFrom: ago(1) });
        const cookie = await login('bel');
        await org(cookie, 'create', data);
        await setPlan(admin, { slug: 'nuevo', planKey: 'esencial', fullAccessUntil: ago(-30) });
        expect((await http(cookie, '/me')).body.active.plan).toMatchObject({ key: 'esencial', isTrial: false });
    });

    it('guarda rubros y colores, y arma el subdominio con el nombre', async () => {
        flags.openSignup = true;
        const cookie = await login('bel');
        const form = { name: ' Uñas & Más ', industries: ['nails', 'spa'], primaryColor: '#3B4BA3', secondaryColor: '#DDE3F7' };
        expect((await org(cookie, 'create', form)).status).toBe(200);
        expect((await admin.select().from(businesses))[0]).toMatchObject({
            slug: 'unas-mas',
            industries: ['nails', 'spa'],
            timezone: 'America/Argentina/Buenos_Aires',
        });
        expect((await http(cookie, '/me')).body.businesses[0]).toMatchObject({ primaryColor: '#3B4BA3', secondaryColor: '#DDE3F7' });

        expect((await org(cookie, 'update', { data: { primaryColor: null, secondaryColor: null } })).status).toBe(200);
        expect((await http(cookie, '/me')).body.businesses[0]).toMatchObject({ primaryColor: null, secondaryColor: null });
    });

    it.each([
        ['Estudio', /^estudio-[0-9a-f]{4}$/],
        ['Admin', /^admin-[0-9a-f]{4}$/],
        ['💅', /^negocio-[0-9a-f]{4}$/],
        ['Peluquería '.repeat(7), /^(peluqueria-){3}pe$/],
    ])('si el nombre "%s" no sirve tal cual, igual consigue un subdominio', async (name, slug) => {
        flags.openSignup = true;
        await login('ana');
        await newBusiness('estudio', 'ana@example.com');
        const cookie = await login('bel');
        expect(await org(cookie, 'create', { name, industries: [] })).toMatchObject({ status: 200, body: { slug: expect.stringMatching(slug) } });
    });

    it.each([{ industries: ['medicina'] }, { primaryColor: 'azul' }, { secondaryColor: '#FFF' }, { name: '   ' }])('rechaza %o', async (bad) => {
        flags.openSignup = true;
        const cookie = await login('bel');
        expect((await org(cookie, 'create', { ...data, industries: [], ...bad })).status).toBe(400);
        await newBusiness('estudio');
        expect((await org(cookie, 'update', { organizationId: (await admin.select().from(businesses))[0]!.id, data: bad })).status).toBe(400);
    });

    it('un solo negocio propio por cuenta, sin contar donde es profesional', async () => {
        flags.openSignup = true;
        const bel = await login('bel');
        const { id } = await newBusiness('estudio');
        expect((await org(bel, 'create', data)).status).toBe(403);

        const ana = await join(bel, id, 'ana');
        expect((await org(ana, 'create', data)).status).toBe(200);
    });

    it('si falla la suscripción no queda un negocio a medias', async () => {
        flags.openSignup = true;
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        await admin.delete(catalogItems);
        const cookie = await login('bel');
        expect((await org(cookie, 'create', data)).status).toBe(500);
        log.mockRestore();
        expect(await admin.select().from(businesses)).toEqual([]);
    });

    it.each(['admin', 'ab', 'Con Espacios', '-guion', 'dos--guiones', 'x'.repeat(41)])('rechaza el subdominio "%s"', async (slug) => {
        flags.openSignup = true;
        const cookie = await login('bel');
        expect((await org(cookie, 'create', { ...data, slug })).status).toBe(400);
        await expect(newBusiness(slug)).rejects.toThrow();
        expect(await admin.select().from(businesses)).toEqual([]);
    });

    it('tampoco deja pasar un subdominio o una zona horaria inválidos al editar', async () => {
        const cookie = await login('bel');
        const { id } = await newBusiness('estudio');
        expect((await org(cookie, 'update', { organizationId: id, data: { slug: 'api' } })).status).toBe(400);
        expect((await org(cookie, 'update', { organizationId: id, data: { timezone: 'Marte/Olimpo' } })).status).toBe(400);
        expect((await org(cookie, 'update', { organizationId: id, data: { name: 'Otro nombre' } })).status).toBe(200);
    });
});

describe('planes y herramientas sueltas', () => {
    it('sumar y terminar el MCP cambia el acceso en el momento', async () => {
        const cookie = await login('bel');
        await newBusiness('estudio');
        expect(await http(cookie, '/probe/mcp')).toMatchObject({ status: 403, body: { code: 'feature_not_available', feature: 'mcp' } });
        await addAddon(admin, { slug: 'estudio', addonKey: 'mcp' });
        expect((await http(cookie, '/probe/mcp')).status).toBe(200);
        await endAddon(admin, { slug: 'estudio', addonKey: 'mcp' });
        expect((await http(cookie, '/probe/mcp')).status).toBe(403);
    });

    it('el plan y los extras de un negocio no afectan a otro', async () => {
        await login('bel');
        await newBusiness('estudio');
        await addAddon(admin, { slug: 'estudio', addonKey: 'mcp' });
        const ana = await login('ana');
        await newBusiness('otro', 'ana@example.com');
        expect((await http(ana, '/probe/mcp')).status).toBe(403);
    });

    it('guarda el precio pactado y un aumento no lo toca', async () => {
        await login('bel');
        await addPrice(admin, { itemKey: 'pro', amount: 100, validFrom: ago(2) });
        await newBusiness('estudio', undefined, { planKey: 'pro' });
        await addPrice(admin, { itemKey: 'pro', amount: 200, validFrom: ago(1) });

        await setPlan(admin, { slug: 'estudio', planKey: 'pro', fullAccessUntil: ago(-30) });
        expect((await admin.select().from(subscriptions))[0]).toMatchObject({ agreedPrice: 100 });

        await setPlan(admin, { slug: 'estudio', planKey: 'esencial' });
        await setPlan(admin, { slug: 'estudio', planKey: 'pro' });
        expect((await admin.select().from(subscriptions))[0]).toMatchObject({ agreedPrice: 200 });
    });

    it('sin fecha nueva, cambiar de plan conserva el vencimiento', async () => {
        await login('bel');
        await newBusiness('estudio', undefined, { fullAccessUntil: ago(1) });
        await setPlan(admin, { slug: 'estudio', planKey: 'pro' });
        expect((await admin.select().from(subscriptions))[0]!.fullAccessUntil).not.toBeNull();
    });

    it('fuera de venta no se contrata, pero quien lo tiene puede renovar', async () => {
        await login('bel');
        await newBusiness('estudio', undefined, { planKey: 'pro' });
        const { createdAt, updatedAt, ...pro } = (await admin.select().from(catalogItems).where(eq(catalogItems.key, 'pro')))[0]!;
        await saveItem(admin, { ...pro, forSale: false } as Parameters<typeof saveItem>[1]);

        await setPlan(admin, { slug: 'estudio', planKey: 'pro', fullAccessUntil: ago(-30) });
        await expect(newBusiness('otro', undefined, { planKey: 'pro' })).rejects.toThrow('no está a la venta');
        expect(await admin.select().from(businesses)).toHaveLength(1);
    });

    it('un extra no se puede asignar como plan, ni al revés', async () => {
        await login('bel');
        await newBusiness('estudio');
        await expect(setPlan(admin, { slug: 'estudio', planKey: 'mcp' })).rejects.toThrow('plan');
        await expect(addAddon(admin, { slug: 'estudio', addonKey: 'pro' })).rejects.toThrow('extra');
        expect(await admin.select().from(businessAddons)).toEqual([]);
    });
});

it('un error inesperado no muestra detalles internos', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const cookie = await login('bel');
    await newBusiness('estudio');
    expect(await http(cookie, '/probe/boom')).toMatchObject({ status: 500, body: { code: 'internal_error' } });
    expect(log).toHaveBeenCalled();
    log.mockRestore();
});

it('los comandos dan de alta, cambian el plan y manejan extras', async () => {
    const cookie = await login('bel');
    const cli = (...args: string[]) => {
        const run = spawnSync('npx', ['tsx', 'src/cli.ts', ...args], { encoding: 'utf8', env: process.env });
        expect(run.stderr).toBe('');
    };
    cli('business:create', '--owner', 'BEL@example.com', '--name', 'Nails', '--slug', 'nails', '--plan', 'esencial');
    cli('business:plan', '--slug', 'nails', '--plan', 'pro', '--until', '2099-01-31');
    cli('business:addon', '--slug', 'nails', '--key', 'reminders_100', '--quantity', '2');
    expect((await http(cookie, '/me')).body.active.access).toMatchObject({ readOnly: false, limits: { reminders: 300 } });
    // El último día cuenta completo, en hora argentina.
    expect((await admin.select().from(subscriptions))[0]!.fullAccessUntil).toEqual(new Date('2099-02-01T03:00:00Z'));
    cli('business:addon', '--slug', 'nails', '--key', 'reminders_100', '--end');
    expect((await http(cookie, '/me')).body.active.access.limits.reminders).toBe(100);
}, 40_000);
