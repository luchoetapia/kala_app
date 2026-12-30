import { Router } from 'express';

import {
    getAppointmentById,
    getAppointmentTeam,
    listAppointmentsInRange,
    patchAppointment,
    postAppointment,
    putAppointmentStatus,
} from '../appointments/appointmentController.js';

export const appointmentsRouter = Router();

appointmentsRouter.get('/', listAppointmentsInRange);
appointmentsRouter.get('/team', getAppointmentTeam);
appointmentsRouter.get('/:id', getAppointmentById);
appointmentsRouter.post('/', postAppointment);
appointmentsRouter.patch('/:id', patchAppointment);
appointmentsRouter.put('/:id/status', putAppointmentStatus);
