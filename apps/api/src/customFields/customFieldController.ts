import type { RequestHandler } from 'express';

import {
    createCustomField,
    getCustomFields,
    getCustomFieldUsage,
    orderCustomFields,
    removeCustomField,
    updateCustomField,
} from './customFieldService.js';

export const listCustomFields: RequestHandler = async (_req, res) => {
    res.json(await getCustomFields(res.locals.ctx));
};

export const getUsage: RequestHandler<{ id: string }> = async (req, res) => {
    const usage = await getCustomFieldUsage(res.locals.ctx, req.params.id);
    if (!usage) return void res.status(404).json({ code: 'not_found' });
    res.json(usage);
};

export const postCustomField: RequestHandler = async (req, res) => {
    res.status(201).json(await createCustomField(res.locals.ctx, req.body));
};

export const patchCustomField: RequestHandler<{ id: string }> = async (req, res) => {
    const field = await updateCustomField(res.locals.ctx, req.params.id, req.body);
    if (!field) return void res.status(404).json({ code: 'not_found' });
    res.json(field);
};

export const putCustomFieldsOrder: RequestHandler = async (req, res) => {
    await orderCustomFields(res.locals.ctx, req.body);
    res.status(204).end();
};

export const deleteCustomField: RequestHandler<{ id: string }> = async (req, res) => {
    if (!(await removeCustomField(res.locals.ctx, req.params.id))) return void res.status(404).json({ code: 'not_found' });
    res.status(204).end();
};
