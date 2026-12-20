import express from 'express';
import cors from 'cors';
import helmet from 'helmet';

import { env } from './env.js'

const app = express();

app.use(helmet());
// El front vive en subdominios por negocio, así que la API acepta credenciales desde ellos.
app.use(cors({ origin: new RegExp(env.WEB_ORIGIN_REGEX), credentials: true }));
app.use(express.json());

app.get('/health', (_req, res) => {
    res.json({ ok: true });
});

const port = Number(process.env.PORT ?? 3000);
app.listen(port, () => console.log(`API en http://localhost:${env.PORT}`));