import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { TERMS_VERSION } from '@kala_app/shared';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, inject, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { assertRlsActive } from '../src/db/assertRlsActive.js';
import { db, pool } from '../src/db/client.js';
import { accounts, users } from '../src/db/schema/auth.js';
import { termsAcceptances } from '../src/db/schema/terms.js';
import { sendEmail } from '../src/email/sendEmail.js';

vi.mock('../src/email/sendEmail.js', () => ({ sendEmail: vi.fn() }));

const PANEL = 'http://localhost:5173';
const email = 'bel@example.com';
const password = 'una-clave-larga';

let server: Server;
let base: string;

beforeAll(async () => {
    server = createApp().listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    base = `http://localhost:${(server.address() as AddressInfo).port}`;
});
afterEach(async () => {
    vi.unstubAllGlobals();
    vi.mocked(sendEmail).mockClear();
    await db.delete(users);
});
afterAll(async () => {
    server.close();
    await pool.end();
});

function call(path: string, { body, cookie = '' }: { body?: object; cookie?: string } = {}) {
    return fetch(`${base}/api/auth${path}`, {
        method: body ? 'POST' : 'GET',
        headers: { origin: PANEL, cookie, ...(body && { 'content-type': 'application/json' }) },
        body: body && JSON.stringify(body),
        redirect: 'manual',
    });
}
const cookiesOf = (res: Response) => res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
const signUp = (data = {}) => call('/sign-up/email', { body: { name: 'Bel', email, password, ...data } });
const signIn = (data = {}) => call('/sign-in/email', { body: { email, password, ...data } });
const sessionOf = async (cookie: string) => (await call('/get-session', { cookie })).json();

function lastLink() {
    const text = vi.mocked(sendEmail).mock.lastCall![0].text;
    const url = new URL(text.match(/http\S+/)![0]);
    return url.pathname.replace('/api/auth', '') + url.search;
}
async function verifiedUser() {
    await signUp();
    await call(lastLink());
}

describe('email y contraseña', () => {
    it('hay que verificar el email antes de entrar', async () => {
        expect((await signUp()).status).toBe(200);
        expect(vi.mocked(sendEmail).mock.lastCall![0].to).toBe(email);
        expect((await signIn()).status).toBe(403);

        await call(lastLink());
        const res = await signIn();
        expect(res.status).toBe(200);
        const cookie = cookiesOf(res);
        expect((await sessionOf(cookie)).user.email).toBe(email);

        await call('/sign-out', { body: {}, cookie });
        expect(await sessionOf(cookie)).toBeNull();
    });

    it('al abrir el enlace queda adentro, y el enlace no sirve para entrar otra vez', async () => {
        await signUp({ callbackURL: `${PANEL}/negocio` });
        const res = await call(lastLink());
        expect(res.headers.get('location')).toBe(`${PANEL}/negocio`);
        expect((await sessionOf(cookiesOf(res))).user.email).toBe(email);

        expect(await sessionOf(cookiesOf(await call(lastLink())))).toBeNull();
    });

    it('si intenta entrar sin verificar, le vuelve a llegar el enlace', async () => {
        await signUp();
        vi.mocked(sendEmail).mockClear();
        await signIn();
        expect(sendEmail).toHaveBeenCalledOnce();
    });

    it('recuperar la contraseña cambia la clave y cierra las sesiones abiertas', async () => {
        await verifiedUser();
        const cookie = cookiesOf(await signIn());
        await call('/request-password-reset', { body: { email, redirectTo: `${PANEL}/nueva-clave` } });

        const location = (await call(lastLink())).headers.get('location')!;
        expect(location.startsWith(`${PANEL}/nueva-clave?token=`)).toBe(true);
        const token = new URL(location).searchParams.get('token');
        expect((await call('/reset-password', { body: { token, newPassword: 'otra-clave-larga' } })).status).toBe(200);

        expect(await sessionOf(cookie)).toBeNull();
        expect((await signIn()).status).toBe(401);
        expect((await signIn({ password: 'otra-clave-larga' })).status).toBe(200);
    });

    it('el mismo email en mayúsculas no crea otra cuenta, y le avisa a quien ya la tiene', async () => {
        await verifiedUser();
        vi.mocked(sendEmail).mockClear();
        const res = await signUp({ email: 'BEL@Example.com' });
        expect(res.status).toBe(200);
        expect(await db.select().from(users)).toHaveLength(1);
        expect(vi.mocked(sendEmail).mock.lastCall![0].subject).toContain('Ya tenés');
    });
});

describe('login social', () => {
    const json = (data: object) => Response.json(data);
    const jwt = (payload: object) =>
        ['e30', Buffer.from(JSON.stringify(payload)).toString('base64url'), 'x'].join('.');

    /** Hace el recorrido completo; solo se simulan las respuestas de Google y Meta. */
    async function social(
        provider: 'google' | 'facebook',
        profile: { email?: string; email_verified?: boolean },
        additionalData?: object,
    ) {
        const realFetch = globalThis.fetch;
        vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
            const url = new URL(input instanceof Request ? input.url : input);
            if (url.hostname === 'localhost') return realFetch(input, init);
            if (url.pathname.endsWith('/debug_token')) {
                return json({ data: { is_valid: true, app_id: 'facebook-id', user_id: 'fb-1' } });
            }
            if (url.pathname.endsWith('/me')) {
                return json({ id: 'fb-1', name: 'Bel', picture: { data: { url: 'https://x/y.png' } }, ...profile });
            }
            return json({
                access_token: 'token',
                id_token: provider === 'google' ? jwt({ sub: 'g-1', name: 'Bel', ...profile }) : undefined,
            });
        });
        const start = await call('/sign-in/social', {
            body: { provider, callbackURL: `${PANEL}/inicio`, errorCallbackURL: `${PANEL}/error`, additionalData },
        });
        const state = new URL((await start.json()).url).searchParams.get('state');
        return call(`/callback/${provider}?code=abc&state=${state}`, { cookie: cookiesOf(start) });
    }

    it('Google crea la cuenta y entra', async () => {
        const res = await social('google', { email, email_verified: true });
        expect(res.headers.get('location')).toBe(`${PANEL}/inicio`);
        expect((await sessionOf(cookiesOf(res))).user).toMatchObject({ email, emailVerified: true });
    });

    it('la casilla de los términos se guarda también al registrarse con Google', async () => {
        await social('google', { email, email_verified: true }, { termsVersion: TERMS_VERSION });
        expect(await db.select().from(termsAcceptances)).toMatchObject([{ version: TERMS_VERSION }]);
    });

    it('Google verificado se vincula a la cuenta que ya existe', async () => {
        await verifiedUser();
        await social('google', { email, email_verified: true });
        expect(await db.select().from(users)).toHaveLength(1);
        expect((await db.select().from(accounts)).map((a) => a.providerId).sort()).toEqual(['credential', 'google']);
    });

    it.each(['google', 'facebook'] as const)('%s con email sin verificar no entra a una cuenta ajena', async (provider) => {
        await verifiedUser();
        const res = await social(provider, { email });
        expect(res.headers.get('location')).toContain(`${PANEL}/error?error=account_not_linked`);
        expect(await db.select().from(accounts)).toHaveLength(1);
        expect(await sessionOf(cookiesOf(res))).toBeNull();
    });

    it('Google no se vincula a una cuenta que nunca verificó su email', async () => {
        await signUp();
        const res = await social('google', { email, email_verified: true });
        expect(res.headers.get('location')).toContain('error=account_not_linked');
    });

    it('Facebook pide verificar el email antes de la primera entrada', async () => {
        const first = await social('facebook', { email });
        expect(first.headers.get('location')).toContain('error=email_not_verified');
        expect(await sessionOf(cookiesOf(first))).toBeNull();

        await call(lastLink());
        const second = await social('facebook', { email });
        expect((await sessionOf(cookiesOf(second))).user.email).toBe(email);
    });

    it('Facebook sin email se rechaza', async () => {
        const res = await social('facebook', {});
        expect(res.headers.get('location')).toContain('error=email_not_found');
        expect(await db.select().from(users)).toEqual([]);
    });
});

describe('términos y condiciones', () => {
    const me = async (cookie: string) => (await fetch(`${base}/me`, { headers: { cookie } })).json();
    const accept = (cookie: string, version?: string) =>
        fetch(`${base}/me/terms`, {
            method: 'POST',
            headers: { origin: PANEL, cookie, 'content-type': 'application/json' },
            body: JSON.stringify({ version }),
        });

    it('quien los acepta al registrarse queda con versión y fecha', async () => {
        await signUp({ termsVersion: TERMS_VERSION });
        const [saved] = await db.select().from(termsAcceptances);
        expect(saved!.version).toBe(TERMS_VERSION);
        expect(Math.abs(Date.now() - saved!.acceptedAt.getTime())).toBeLessThan(60_000);
        expect((await me(cookiesOf(await call(lastLink())))).termsAccepted).toBe(true);
    });

    it('quien no aceptó la versión vigente los acepta después, y repetirlo conserva la fecha', async () => {
        await signUp({ termsVersion: 'vieja' });
        const cookie = cookiesOf(await call(lastLink()));
        expect((await me(cookie)).termsAccepted).toBe(false);

        expect((await accept('', TERMS_VERSION)).status).toBe(401);
        for (const version of ['vieja', undefined]) expect((await accept(cookie, version)).status).toBe(409);
        expect(await db.select().from(termsAcceptances)).toEqual([]);

        expect((await accept(cookie, TERMS_VERSION)).status).toBe(204);
        const first = await db.select().from(termsAcceptances);
        expect((await accept(cookie, TERMS_VERSION)).status).toBe(204);
        expect(await db.select().from(termsAcceptances)).toEqual(first);
        expect((await me(cookie)).termsAccepted).toBe(true);
    });

    it('la API no puede cambiar ni borrar una aceptación', async () => {
        await signUp({ termsVersion: TERMS_VERSION });
        await expect(db.update(termsAcceptances).set({ version: 'otra' })).rejects.toThrow();
        await expect(db.delete(termsAcceptances)).rejects.toThrow();
    });
});

describe('protecciones', () => {
    it('solo el panel puede usar la sesión desde el navegador', async () => {
        const res = await fetch(`${base}/health`, { headers: { origin: 'https://otro.example.com' } });
        expect(res.headers.get('access-control-allow-origin')).toBe(PANEL);
    });

    it('no redirige a sitios ajenos después de verificar', async () => {
        expect((await signUp({ callbackURL: 'https://otro.example.com' })).status).toBe(403);
    });

    it('la API no arranca si su rol puede saltear RLS', async () => {
        await expect(assertRlsActive(db)).resolves.toBeUndefined();
        const adminPool = new Pool({ connectionString: inject('testAdminUrl') });
        await expect(assertRlsActive(drizzle(adminPool))).rejects.toThrow('kala_app');
        await adminPool.end();
    });
});
