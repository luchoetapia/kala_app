import { defineConfig } from 'vitest/config';

// Base aparte: las pruebas la borran y la crean de nuevo en cada corrida.
const adminUrl = new URL(
    process.env.TEST_DATABASE_ADMIN_URL ?? 'postgresql://postgres:postgres@localhost:5432/postgres',
);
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
        },
    },
});
