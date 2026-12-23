import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

import { env } from '../env.js';

export const pool = new Pool({ connectionString: env.DATABASE_URL });
// Sin esto, una conexión inactiva que Postgres corta tira abajo toda la API.
pool.on('error', (error) => console.error('Conexión inactiva cerrada:', error.message));

export const db = drizzle(pool);
