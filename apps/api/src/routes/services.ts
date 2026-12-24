import { Router } from 'express';

import { getServiceById, listServicesPage, patchService, postService } from '../businessServices/serviceController.js';

export const servicesRouter = Router();

servicesRouter.get('/', listServicesPage);
servicesRouter.get('/:id', getServiceById);
servicesRouter.post('/', postService);
servicesRouter.patch('/:id', patchService);
