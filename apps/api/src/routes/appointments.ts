import { Router } from 'express';

import {
    deletePastWork,
    getAppointmentById,
    getAppointmentTeam,
    listAppointmentsInRange,
    patchAppointment,
    postAppointment,
    postWalkIn,
    postWorkPhoto,
    putAppointmentStatus,
    putCompletion,
} from '../appointments/appointmentController.js';
import { imageBody } from '../storage/image.js';

export const appointmentsRouter = Router();

appointmentsRouter.get('/', listAppointmentsInRange);
appointmentsRouter.get('/team', getAppointmentTeam);
appointmentsRouter.get('/:id', getAppointmentById);
appointmentsRouter.post('/', postAppointment);
appointmentsRouter.post('/walk-in', postWalkIn);
appointmentsRouter.patch('/:id', patchAppointment);
appointmentsRouter.put('/:id/status', putAppointmentStatus);
appointmentsRouter.put('/:id/completion', putCompletion);
appointmentsRouter.delete('/:id/works/:workId', deletePastWork);
appointmentsRouter.post('/:id/works/:workId/photos/:kind', imageBody, postWorkPhoto);
