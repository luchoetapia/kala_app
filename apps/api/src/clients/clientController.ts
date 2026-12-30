import type { RequestHandler } from 'express';

import { createClient, getClient, getClients, removeClient, updateClient } from './clientService.js';

export const listClientsPage: RequestHandler = async (req, res) => {
    res.json(await getClients(res.locals.ctx, req.query));
};

export const getClientById: RequestHandler<{ id: string }> = async (req, res) => {
    const client = await getClient(res.locals.ctx, req.params.id);
    if (!client) return void res.status(404).json({ code: 'not_found' });
    res.json(client);
};

export const postClient: RequestHandler = async (req, res) => {
    res.status(201).json(await createClient(res.locals.ctx, req.body ?? {}));
};

export const patchClient: RequestHandler<{ id: string }> = async (req, res) => {
    const client = await updateClient(res.locals.ctx, req.params.id, req.body ?? {});
    if (!client) return void res.status(404).json({ code: 'not_found' });
    res.json(client);
};

export const deleteClientById: RequestHandler<{ id: string }> = async (req, res) => {
    if (!(await removeClient(res.locals.ctx, req.params.id))) return void res.status(404).json({ code: 'not_found' });
    res.status(204).end();
};
