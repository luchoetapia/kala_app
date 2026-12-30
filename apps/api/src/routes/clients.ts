import { Router } from 'express';

import {
    deleteClientById,
    getClientById,
    listClientsPage,
    patchClient,
    postClient,
} from '../clients/clientController.js';

export const clientsRouter = Router();

clientsRouter.get('/', listClientsPage);
clientsRouter.get('/:id', getClientById);
clientsRouter.post('/', postClient);
clientsRouter.patch('/:id', patchClient);
clientsRouter.delete('/:id', deleteClientById);
