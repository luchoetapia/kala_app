import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';

import { AccessError } from './access/assert.js';
import { ConflictError } from './ConflictError.js';

export const handleErrors: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof AccessError) return void res.status(403).json({ code: error.code, ...error.details });
    if (error instanceof ConflictError) return void res.status(409).json({ code: error.code, ...error.details });
    if (error instanceof ZodError) return void res.status(400).json({ code: 'bad_request', issues: error.issues });
    // Errores de express.json(): cuerpo inválido o demasiado grande.
    if (error?.expose && error.status < 500) return void res.status(error.status).json({ code: 'bad_request' });

    console.error(error);
    res.status(500).json({ code: 'internal_error' });
};
