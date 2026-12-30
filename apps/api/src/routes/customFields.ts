import { Router } from 'express';

import {
    deleteCustomField,
    getUsage,
    listCustomFields,
    patchCustomField,
    postCustomField,
    putCustomFieldsOrder,
} from '../customFields/customFieldController.js';

export const customFieldsRouter = Router();

customFieldsRouter.get('/', listCustomFields);
customFieldsRouter.get('/:id/usage', getUsage);
customFieldsRouter.post('/', postCustomField);
customFieldsRouter.put('/order', putCustomFieldsOrder);
customFieldsRouter.patch('/:id', patchCustomField);
customFieldsRouter.delete('/:id', deleteCustomField);
