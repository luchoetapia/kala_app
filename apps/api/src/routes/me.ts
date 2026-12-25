import { fromNodeHeaders } from 'better-auth/node';
import type { RequestHandler } from 'express';

import { auth } from '../auth/auth.js';
import { getContext, getMemberships } from '../business/context.js';
import { hasAcceptedTerms } from '../terms/termsService.js';

/** Lo que el panel necesita para mostrar u ocultar; la que decide es la API. */
export const getMe: RequestHandler = async (req, res) => {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!session) return void res.status(401).json({ code: 'unauthenticated' });

    const { id, name, email, image } = session.user;
    const own = await getMemberships(id);
    const ctx = await getContext(id, session.session.activeOrganizationId, own);
    res.json({
        user: { id, name, email, image },
        termsAccepted: await hasAcceptedTerms(id),
        businesses: own,
        active: ctx && {
            businessId: ctx.businessId,
            role: ctx.role,
            plan: ctx.plan,
            isDeactivated: ctx.isDeactivated,
            access: {
                features: ctx.access.features,
                limits: ctx.access.limits,
                readOnly: ctx.access.readOnly || ctx.isDeactivated,
            },
        },
    });
};
