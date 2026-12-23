import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, beforeAll, expect, inject, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { addAddon, createBusiness, endAddon, setPlan } from '../src/business/businessService.js';
import { seedCatalog } from '../src/catalog/seed.js';
import { pool } from '../src/db/client.js';
import { catalogItems, subscriptions } from '../src/db/schema/access.js';
import { businesses, users } from '../src/db/schema/auth.js';
import { sendEmail } from '../src/email/sendEmail.js';

vi.mock('../src/email/sendEmail.js', () => ({ sendEmail: vi.fn() }));

const adminPool = new Pool({ connectionString: inject('testAdminUrl') });
const admin = drizzle(adminPool);
const password = 'una-clave-larga';
const slug = 'nails';

let server: Server;
let base: string;

beforeAll(async () => {
    await seedCatalog(admin);
    server = createApp().listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    base = `http://localhost:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
    server.close();
    await admin.delete(businesses);
    await admin.delete(users);
    await admin.delete(catalogItems);
    await adminPool.end();
    await pool.end();
});

async function http(path: string, { cookie = '', body }: { cookie?: string; body?: object } = {}) {
    const res = await fetch(base + path, {
        method: body ? 'POST' : 'GET',
        headers: { origin: 'http://localhost:5173', cookie, ...(body && { 'content-type': 'application/json' }) },
        body: body && JSON.stringify(body),
        redirect: 'manual',
    });
    expect(res.status, path).toBeLessThan(400);
    return res;
}
const lastEmail = () => vi.mocked(sendEmail).mock.lastCall![0].text;
const activeOf = async (cookie: string) => (await (await http('/me', { cookie })).json()).active;

async function register(name: string) {
    const email = `${name}@example.com`;
    await http('/api/auth/sign-up/email', { body: { name, email, password } });
    const link = new URL(lastEmail().match(/http\S+/)![0]);
    await http(link.pathname + link.search);
    const res = await http('/api/auth/sign-in/email', { body: { email, password } });
    return res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
}

it('del registro al vencimiento, pasando por equipo y herramientas sueltas', async () => {
    const bel = await register('bel');
    expect(await activeOf(bel)).toBeNull();

    const { id } = await createBusiness(admin, {
        ownerEmail: 'bel@example.com', name: 'Nails', slug, planKey: 'esencial', fullAccessUntil: null,
    });
    await http('/api/auth/organization/invite-member', {
        cookie: bel, body: { organizationId: id, email: 'ana@example.com', role: 'professional' },
    });
    const invitationId = lastEmail().match(/invitacion\/(\S+)/)![1];
    const ana = await register('ana');
    await http('/api/auth/organization/accept-invitation', { cookie: ana, body: { invitationId } });
    expect(await activeOf(ana)).toMatchObject({ businessId: id, role: 'professional', access: { features: [], readOnly: false } });

    await addAddon(admin, { slug, addonKey: 'mcp' });
    expect((await activeOf(ana)).access.features).toEqual(['mcp']);
    await endAddon(admin, { slug, addonKey: 'mcp' });
    expect((await activeOf(ana)).access.features).toEqual([]);

    await setPlan(admin, { slug, planKey: 'pro', fullAccessUntil: new Date(Date.now() - 1000) });
    expect((await activeOf(bel)).access).toMatchObject({ readOnly: true, limits: { professionals: 5 } });

    // Un negocio que se quedó sin suscripción no habilita nada.
    await admin.delete(subscriptions).where(eq(subscriptions.businessId, id));
    expect((await activeOf(bel)).access).toEqual({
        features: [], limits: { professionals: 0, reminders: 0, ai_messages: 0 }, readOnly: true,
    });
});

it('sigue funcionando si Postgres corta las conexiones inactivas', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    await pool.query('select 1');
    await admin.execute(sql`
        select pg_terminate_backend(pid) from pg_stat_activity
        where datname = current_database() and pid <> pg_backend_pid()`);
    await vi.waitFor(() => expect(log).toHaveBeenCalled());
    expect((await pool.query('select 1 as ok')).rows).toEqual([{ ok: 1 }]);
    log.mockRestore();
});
