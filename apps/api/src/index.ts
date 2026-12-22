import express from 'express';
import cors from 'cors';
import helmet from 'helmet';

import { env } from './env.js'

const app = express();

app.use(helmet());
// Solo el panel usa la sesión; las reservas públicas van sin credenciales.
app.use(cors({ origin: env.WEB_APP_ORIGIN, credentials: true }));
app.use(express.json());

app.get('/health', (_req, res) => {
    res.json({ ok: true });
});

app.listen(env.PORT, () => console.log(`API en http://localhost:${env.PORT}`));
