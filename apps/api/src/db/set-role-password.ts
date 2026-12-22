import 'dotenv/config';
import { Client } from 'pg';

const { DATABASE_ADMIN_URL, DATABASE_URL } = process.env;
if (!DATABASE_ADMIN_URL || !DATABASE_URL) throw new Error('Faltan DATABASE_ADMIN_URL o DATABASE_URL');

const { username, password } = new URL(DATABASE_URL);
// El pooler de Supabase agrega el proyecto al usuario: kala_app.<proyecto>.
if (username.split('.')[0] !== 'kala_app' || !password) {
    throw new Error('DATABASE_URL tiene que usar el rol kala_app y llevar su clave');
}

const client = new Client({ connectionString: DATABASE_ADMIN_URL });
await client.connect();
try {
    await client.query(`alter role kala_app login password ${client.escapeLiteral(decodeURIComponent(password))}`);
    console.log('Listo: kala_app ya puede iniciar sesión.');
} finally {
    await client.end();
}
