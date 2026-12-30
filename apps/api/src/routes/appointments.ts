import { Router } from 'express';

import {
    getAppointmentById,
    getAppointmentTeam,
    listAppointmentsInRange,
    postAppointment,
} from '../appointments/appointmentController.js';

export const appointmentsRouter = Router();

appointmentsRouter.get('/', listAppointmentsInRange);
appointmentsRouter.get('/team', getAppointmentTeam);
appointmentsRouter.get('/:id', getAppointmentById);
appointmentsRouter.post('/', postAppointment);
