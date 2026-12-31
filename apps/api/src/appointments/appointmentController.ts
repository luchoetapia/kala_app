import type { appointmentsQuerySchema } from '@kala_app/shared';
import type { RequestHandler } from 'express';
import type { z } from 'zod';

import {
    changeAppointmentStatus,
    createAppointment,
    createWalkIn,
    getAppointment,
    getAppointments,
    getTeam,
    updateAppointment,
} from './appointmentService.js';
import { addPhoto, completeAppointment, createPastWork, getWorks, removePastWork } from './workService.js';

export const listAppointmentsInRange: RequestHandler = async (req, res) => {
    res.json(await getAppointments(res.locals.ctx, req.query as z.input<typeof appointmentsQuerySchema>));
};

export const getAppointmentTeam: RequestHandler = async (req, res) => {
    res.json(await getTeam(res.locals.ctx, req.query as z.input<typeof appointmentsQuerySchema>));
};

export const getAppointmentById: RequestHandler<{ id: string }> = async (req, res) => {
    const appointment = await getAppointment(res.locals.ctx, req.params.id);
    if (!appointment) return void res.status(404).json({ code: 'not_found' });
    res.json(appointment);
};

export const postAppointment: RequestHandler = async (req, res) => {
    res.status(201).json(await createAppointment(res.locals.ctx, req.body ?? {}));
};

export const postWalkIn: RequestHandler = async (req, res) => {
    res.status(201).json(await createWalkIn(res.locals.ctx, req.body ?? {}));
};

export const patchAppointment: RequestHandler<{ id: string }> = async (req, res) => {
    const appointment = await updateAppointment(res.locals.ctx, req.params.id, req.body ?? {});
    if (!appointment) return void res.status(404).json({ code: 'not_found' });
    res.json(appointment);
};

export const putAppointmentStatus: RequestHandler<{ id: string }> = async (req, res) => {
    const appointment = await changeAppointmentStatus(res.locals.ctx, req.params.id, req.body ?? {});
    if (!appointment) return void res.status(404).json({ code: 'not_found' });
    res.json(appointment);
};

export const putCompletion: RequestHandler<{ id: string }> = async (req, res) => {
    const appointment = await completeAppointment(res.locals.ctx, req.params.id, req.body ?? {});
    if (!appointment) return void res.status(404).json({ code: 'not_found' });
    res.json(appointment);
};

export const postWorkPhoto: RequestHandler<{ id: string; workId: string; kind: string }> = async (req, res) => {
    const photo = await addPhoto(res.locals.ctx, req.params, req.body);
    if (!photo) return void res.status(404).json({ code: 'not_found' });
    res.status(201).json(photo);
};

export const listWorksPage: RequestHandler = async (req, res) => {
    res.json(await getWorks(res.locals.ctx, req.query));
};

export const postPastWork: RequestHandler = async (req, res) => {
    res.status(201).json(await createPastWork(res.locals.ctx, req.body ?? {}));
};

export const deletePastWork: RequestHandler<{ id: string; workId: string }> = async (req, res) => {
    if (!(await removePastWork(res.locals.ctx, req.params))) return void res.status(404).json({ code: 'not_found' });
    res.status(204).end();
};
