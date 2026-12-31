import { Router } from 'express';

import { listWorksPage, postPastWork } from '../appointments/appointmentController.js';

export const worksRouter = Router();

worksRouter.get('/', listWorksPage);
worksRouter.post('/', postPastWork);
