import 'dotenv/config';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Client } from 'pg';

const { DATABASE_ADMIN_URL } = process.env;
if (!DATABASE_ADMIN_URL) throw new Error('Falta DATABASE_ADMIN_URL');

// `drizzle-kit migrate` termina sin mostrar el error de Postgres.
const client = new Client({ connectionString: DATABASE_ADMIN_URL });
try {
    await client.connect();
    await migrate(drizzle(client), { migrationsFolder: './drizzle' });
    console.log('Migraciones aplicadas.');
} catch (error) {
    console.error('No se pudo migrar:', error);
    process.exitCode = 1;
} finally {
    await client.end();
}
