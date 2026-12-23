import { fromNodeHeaders } from 'better-auth/node';
import type { RequestHandler } from 'express';

import { auth } from '../auth/auth.js';
import { type Ctx, getContext, getMemberships } from './context.js';

declare global {
    namespace Express {
        interface Locals {
            ctx: Ctx;
        }
    }
}

// La membresía y el acceso se leen en cada pedido: quitar a alguien o un extra rige en el momento.
export const requireBusiness: RequestHandler = async (req, res, next) => {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!session) return void res.status(401).json({ code: 'unauthenticated' });

    const own = await getMemberships(session.user.id);
    const ctx = await getContext(session.user.id, session.session.activeOrganizationId, own);
    if (!ctx) return void res.status(403).json({ code: 'no_business' });

    res.locals.ctx = ctx;
    next();
};
