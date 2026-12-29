import { Router } from 'express';

import {
    deletePhoto,
    deleteTimeOffById,
    getProfessionalById,
    getProfessionalsSummary,
    listProfessionalsPage,
    patchProfessional,
    postProfessional,
    postTimeOff,
    putPhoto,
} from '../professionals/professionalController.js';
import { imageBody } from '../storage/image.js';

export const professionalsRouter = Router();

professionalsRouter.get('/', listProfessionalsPage);
professionalsRouter.get('/summary', getProfessionalsSummary);
professionalsRouter.get('/:id', getProfessionalById);
professionalsRouter.post('/', postProfessional);
professionalsRouter.patch('/:id', patchProfessional);
professionalsRouter.put('/:id/photo', imageBody, putPhoto);
professionalsRouter.delete('/:id/photo', deletePhoto);
professionalsRouter.post('/:id/time-off', postTimeOff);
professionalsRouter.delete('/:id/time-off/:timeOffId', deleteTimeOffById);
