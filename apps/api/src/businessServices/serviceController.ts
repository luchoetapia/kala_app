import type { RequestHandler } from 'express';

import { createService, getCategories, getService, getServices, updateService } from './serviceService.js';

export const listServicesPage: RequestHandler = async (req, res) => {
    res.json(await getServices(res.locals.ctx, req.query));
};

export const listServiceCategories: RequestHandler = async (_req, res) => {
    res.json(await getCategories(res.locals.ctx));
};

export const getServiceById: RequestHandler<{ id: string }> = async (req, res) => {
    const service = await getService(res.locals.ctx, req.params.id);
    if (!service) return void res.status(404).json({ code: 'not_found' });
    res.json(service);
};

export const postService: RequestHandler = async (req, res) => {
    res.status(201).json(await createService(res.locals.ctx, req.body));
};

export const patchService: RequestHandler<{ id: string }> = async (req, res) => {
    const service = await updateService(res.locals.ctx, req.params.id, req.body);
    if (!service) return void res.status(404).json({ code: 'not_found' });
    res.json(service);
};
