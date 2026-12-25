import { Router } from 'express';

import {
    deleteTimeOffById,
    getProfessionalById,
    getProfessionalsSummary,
    listProfessionalsPage,
    patchProfessional,
    postProfessional,
    postTimeOff,
} from '../professionals/professionalController.js';

export const professionalsRouter = Router();

professionalsRouter.get('/', listProfessionalsPage);
professionalsRouter.get('/summary', getProfessionalsSummary);
professionalsRouter.get('/:id', getProfessionalById);
professionalsRouter.post('/', postProfessional);
professionalsRouter.patch('/:id', patchProfessional);
professionalsRouter.post('/:id/time-off', postTimeOff);
professionalsRouter.delete('/:id/time-off/:timeOffId', deleteTimeOffById);
