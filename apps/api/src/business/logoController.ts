import type { RequestHandler } from 'express';

import { setLogo } from './logoService.js';

export const putLogo: RequestHandler<{ kind: string }> = async (req, res) => {
    res.json(await setLogo(res.locals.ctx, req.params.kind, req.body));
};

export const deleteLogo: RequestHandler<{ kind: string }> = async (req, res) => {
    res.json(await setLogo(res.locals.ctx, req.params.kind, null));
};
