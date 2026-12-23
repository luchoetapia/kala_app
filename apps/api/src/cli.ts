import 'dotenv/config';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';

import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { z } from 'zod';

import { addPrice, countBusinessesUsing, getItem, saveItem } from './catalog/catalogService.js';
import { seedCatalog } from './catalog/seed.js';

const USAGE = `Comandos:
  db:seed
  catalog:item   --key pro [--type plan|addon] [--name "Pro"] [--features mcp,reports]
                 [--limits professionals=5,reminders=100] [--for-sale | --no-for-sale]
  catalog:price  --key pro --amount 29900 [--from 2027-01-01]`;

const { DATABASE_ADMIN_URL } = process.env;
if (!DATABASE_ADMIN_URL) throw new Error('Falta DATABASE_ADMIN_URL');
const pool = new Pool({ connectionString: DATABASE_ADMIN_URL });
const db = drizzle(pool);

const [command = '', ...args] = process.argv.slice(2);

const commands: Record<string, () => Promise<void>> = {
    async 'db:seed'() {
        const created = await seedCatalog(db);
        console.log(created.length ? `Creados: ${created.join(', ')}` : 'El catálogo ya estaba cargado.');
    },

    async 'catalog:item'() {
        const { values } = parseArgs({
            args,
            allowNegative: true,
            options: {
                key: { type: 'string' },
                type: { type: 'string' },
                name: { type: 'string' },
                features: { type: 'string' },
                limits: { type: 'string' },
                'for-sale': { type: 'boolean' },
            },
        });
        const key = required(values.key, '--key');
        const current = await getItem(db, key);
        const input = {
            key,
            type: values.type ?? current?.type,
            name: values.name ?? current?.name,
            features: values.features === undefined ? (current?.features ?? []) : list(values.features),
            limits: values.limits === undefined ? (current?.limits ?? {}) : parseLimits(values.limits),
            forSale: values['for-sale'] ?? current?.forSale,
        };

        const affected = await countBusinessesUsing(db, key);
        if (affected > 0 && !(await confirm(`Lo tienen contratado ${affected} negocio(s) y el cambio rige ya. ¿Seguir?`))) {
            console.log('Sin cambios.');
            return;
        }
        // saveItem valida: lo que falte o esté mal en `input` se rechaza ahí.
        console.log('Guardado:', await saveItem(db, input as Parameters<typeof saveItem>[1]));
    },

    async 'catalog:price'() {
        const { values } = parseArgs({
            args,
            options: { key: { type: 'string' }, amount: { type: 'string' }, from: { type: 'string' } },
        });
        const amount = required(values.amount, '--amount');
        // "29.900" se leería como 29,9: solo se aceptan pesos enteros o con dos decimales.
        if (!/^\d+(\.\d{2})?$/.test(amount)) throw new Error('--amount va sin separador de miles: 29900 o 29900.50');
        const price = await addPrice(db, {
            itemKey: required(values.key, '--key'),
            amount: Number(amount),
            validFrom: values.from ? parseDate(values.from) : new Date(),
        });
        console.log(
            `${price.itemKey}: ${price.amount.toLocaleString('es-AR', { style: 'currency', currency: 'ARS' })} por mes,`,
            `desde ${price.validFrom.toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', hourCycle: 'h23' })}`,
        );
    },
};

function required(value: string | undefined, flag: string) {
    if (!value) throw new Error(`Falta ${flag}`);
    return value;
}

function list(value: string) {
    return value.split(',').map((v) => v.trim()).filter(Boolean);
}

function parseLimits(value: string) {
    return Object.fromEntries(
        list(value).map((pair) => {
            const [limit, amount] = pair.split('=');
            return [limit, amount ? Number(amount) : NaN];
        }),
    );
}

function parseDate(value: string) {
    const date = new Date(`${value}T00:00:00-03:00`);
    if (Number.isNaN(date.getTime())) throw new Error('--from va con el formato AAAA-MM-DD');
    return date;
}

async function confirm(question: string) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const answer = await rl.question(`${question} (s/N) `);
    rl.close();
    return answer.trim().toLowerCase() === 's';
}

try {
    const run = Object.hasOwn(commands, command) ? commands[command] : undefined;
    if (run) await run();
    else {
        console.log(USAGE);
        process.exitCode = 1;
    }
} catch (error) {
    // drizzle guarda el motivo real de Postgres en `cause`.
    const reason = error instanceof Error && error.cause ? error.cause : error;
    console.error(reason instanceof z.ZodError ? z.prettifyError(reason) : reason instanceof Error ? reason.message : reason);
    process.exitCode = 1;
} finally {
    await pool.end();
}
