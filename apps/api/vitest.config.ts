import { config } from 'dotenv';
import { defineConfig } from 'vitest/config';

const { DATABASE_ADMIN_URL } = { ...config({ processEnv: {}, quiet: true }).parsed, ...process.env };
if (!DATABASE_ADMIN_URL) throw new Error('Falta DATABASE_ADMIN_URL en .env');

// Mismo servidor, base aparte: las pruebas borran y crean kala_test en cada corrida.
const adminUrl = new URL(DATABASE_ADMIN_URL);
if (!['localhost', '127.0.0.1'].includes(adminUrl.hostname)) {
    throw new Error('Las pruebas solo corren contra un Postgres local');
}
const testAdminUrl = new URL(adminUrl);
testAdminUrl.pathname = '/kala_test';
const testApiUrl = new URL(testAdminUrl);
testApiUrl.searchParams.set('options', '-c role=kala_app');

export default defineConfig({
    test: {
        globalSetup: './test/setup.ts',
        fileParallelism: false,
        provide: { adminUrl: adminUrl.href, testAdminUrl: testAdminUrl.href },
        env: {
            API_URL: 'http://localhost:3000',
            WEB_APP_ORIGIN: 'http://localhost:5173',
            DATABASE_URL: testApiUrl.href.replaceAll('+', '%20'),
            DATABASE_ADMIN_URL: testAdminUrl.href,
            BETTER_AUTH_SECRET: 'solo-para-pruebas-0123456789-abcdefghij',
            OPEN_SIGNUP: 'false',
            GOOGLE_CLIENT_ID: 'google-id',
            GOOGLE_CLIENT_SECRET: 'google-secret',
            FACEBOOK_CLIENT_ID: 'facebook-id',
            FACEBOOK_CLIENT_SECRET: 'facebook-secret',
            CLIENT_IP_HEADER: '',
            // Falsas a propósito: con las del .env, las pruebas escribirían en el bucket real.
            SUPABASE_URL: 'https://storage.test',
            SUPABASE_SECRET_KEY: 'clave-de-prueba',
            SUPABASE_BUCKET: 'bucket-de-prueba',
            SUPABASE_PRIVATE_BUCKET: 'privado-de-prueba',
        },
    },
});
