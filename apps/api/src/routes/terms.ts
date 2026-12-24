import { fromNodeHeaders } from 'better-auth/node';
import type { RequestHandler } from 'express';

import { auth } from '../auth/auth.js';
import { acceptTerms } from '../terms/termsService.js';

export const postTerms: RequestHandler = async (req, res) => {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!session) return void res.status(401).json({ code: 'unauthenticated' });

    if (!(await acceptTerms(session.user.id, req.body?.version))) return void res.status(409).json({ code: 'terms_outdated' });
    res.status(204).end();
};
