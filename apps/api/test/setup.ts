import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Client } from 'pg';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
    export interface ProvidedContext {
        adminUrl: string;
        testAdminUrl: string;
    }
}

export default async function setup({ config }: TestProject) {
    const { adminUrl, testAdminUrl } = config.provide as { adminUrl: string; testAdminUrl: string };

    const admin = new Client({ connectionString: adminUrl });
    await admin.connect();
    await admin.query('drop database if exists kala_test with (force)');
    await admin.query('create database kala_test');
    await admin.end();

    const test = new Client({ connectionString: testAdminUrl });
    await test.connect();
    await migrate(drizzle(test), { migrationsFolder: './drizzle' });
    await test.end();
}
