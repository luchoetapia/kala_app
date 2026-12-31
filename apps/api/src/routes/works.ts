import { Router } from 'express';

import { listWorksPage } from '../appointments/appointmentController.js';

export const worksRouter = Router();

worksRouter.get('/', listWorksPage);
