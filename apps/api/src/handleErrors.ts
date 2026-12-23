import type { ErrorRequestHandler } from 'express';

import { AccessError } from './access/assert.js';

export const handleErrors: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof AccessError) return void res.status(403).json({ code: error.code, ...error.details });
    // Errores de express.json(): cuerpo inválido o demasiado grande.
    if (error?.expose && error.status < 500) return void res.status(error.status).json({ code: 'bad_request' });

    console.error(error);
    res.status(500).json({ code: 'internal_error' });
};
