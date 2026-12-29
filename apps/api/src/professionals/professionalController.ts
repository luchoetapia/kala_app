import type { RequestHandler } from 'express';

import {
    addTimeOff,
    createProfessional,
    getProfessional,
    getProfessionals,
    getTeamSummary,
    removeTimeOff,
    setPhoto,
    updateProfessional,
} from './professionalService.js';

export const listProfessionalsPage: RequestHandler = async (req, res) => {
    res.json(await getProfessionals(res.locals.ctx, req.query));
};

export const getProfessionalsSummary: RequestHandler = async (_req, res) => {
    res.json(await getTeamSummary(res.locals.ctx));
};

export const getProfessionalById: RequestHandler<{ id: string }> = async (req, res) => {
    const professional = await getProfessional(res.locals.ctx, req.params.id);
    if (!professional) return void res.status(404).json({ code: 'not_found' });
    res.json(professional);
};

export const postProfessional: RequestHandler = async (req, res) => {
    res.status(201).json(await createProfessional(res.locals.ctx, req.body));
};

export const patchProfessional: RequestHandler<{ id: string }> = async (req, res) => {
    const professional = await updateProfessional(res.locals.ctx, req.params.id, req.body);
    if (!professional) return void res.status(404).json({ code: 'not_found' });
    res.json(professional);
};

export const putPhoto: RequestHandler<{ id: string }> = async (req, res) => {
    const professional = await setPhoto(res.locals.ctx, req.params.id, req.body);
    if (!professional) return void res.status(404).json({ code: 'not_found' });
    res.json(professional);
};

export const deletePhoto: RequestHandler<{ id: string }> = async (req, res) => {
    const professional = await setPhoto(res.locals.ctx, req.params.id, null);
    if (!professional) return void res.status(404).json({ code: 'not_found' });
    res.json(professional);
};

export const postTimeOff: RequestHandler<{ id: string }> = async (req, res) => {
    const timeOff = await addTimeOff(res.locals.ctx, req.params.id, req.body);
    if (!timeOff) return void res.status(404).json({ code: 'not_found' });
    res.status(201).json(timeOff);
};

export const deleteTimeOffById: RequestHandler<{ id: string; timeOffId: string }> = async (req, res) => {
    if (!(await removeTimeOff(res.locals.ctx, req.params.id, req.params.timeOffId))) {
        return void res.status(404).json({ code: 'not_found' });
    }
    res.status(204).end();
};
