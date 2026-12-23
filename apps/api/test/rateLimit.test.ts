import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { afterAll, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { pool } from '../src/db/client.js';

// Better Auth solo limita intentos en producción.
vi.hoisted(() => {
    process.env.NODE_ENV = 'production';
    process.env.CLIENT_IP_HEADER = 'x-real-ip';
});
vi.mock('../src/email/sendEmail.js', () => ({ sendEmail: vi.fn() }));

const server: Server = createApp().listen(0);
afterAll(async () => {
    server.close();
    await pool.end();
});

it('los intentos fallidos de una persona no bloquean a las demás', async () => {
    const attempt = async (ip: string) => {
        const { port } = server.address() as AddressInfo;
        const res = await fetch(`http://localhost:${port}/api/auth/sign-in/email`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', origin: 'http://localhost:5173', 'x-real-ip': ip },
            body: JSON.stringify({ email: 'nadie@example.com', password: 'una-clave-larga' }),
        });
        return res.status;
    };
    const statuses = [];
    for (let i = 0; i < 5; i++) statuses.push(await attempt('203.0.113.1'));
    expect(statuses.at(0)).toBe(401);
    expect(statuses.at(-1)).toBe(429);
    expect(await attempt('203.0.113.2')).toBe(401);
});
