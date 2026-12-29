import { Router } from 'express';

import { deleteLogo, putLogo } from '../business/logoController.js';
import { imageBody } from '../storage/image.js';

export const businessRouter = Router();

businessRouter.put('/logos/:kind', imageBody, putLogo);
businessRouter.delete('/logos/:kind', deleteLogo);
