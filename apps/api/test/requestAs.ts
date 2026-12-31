import type { AddressInfo } from 'node:net';

import express, { type Router } from 'express';

import type { Ctx } from '../src/business/context.js';
import { handleErrors } from '../src/handleErrors.js';

/** Hace un pedido a esas rutas con el contexto ya resuelto, sin pasar por la sesión. */
export async function requestAs(ctx: Partial<Ctx>, router: Router, method: string, path = '/', body?: object | Buffer) {
    const app = express();
    app.use(express.json());
    app.use((_req, res, next) => {
        res.locals.ctx = { role: 'owner', access: { readOnly: false }, isDeactivated: false, ...ctx } as Ctx;
        next();
    });
    app.use(router);
    app.use(handleErrors);
    const server = app.listen(0);
    try {
        const res = await fetch(`http://localhost:${(server.address() as AddressInfo).port}${path}`, {
            method,
            headers: { 'content-type': Buffer.isBuffer(body) ? 'image/png' : 'application/json', connection: 'close' },
            body: Buffer.isBuffer(body) ? new Uint8Array(body) : body && JSON.stringify(body),
        });
        const text = await res.text();
        return { status: res.status, body: text ? JSON.parse(text) : null };
    } finally {
        server.close();
    }
}
