import { type AppointmentView, type ProductView, stockAfter, type SupplyInput, type SupplyView, toSupplyInput as again } from '@kala_app/shared';
import { eq, inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, beforeEach, describe, expect, inject, it, vi } from 'vitest';

import type { Ctx } from '../src/business/context.js';
import { pool } from '../src/db/client.js';
import { appointmentItems, appointments } from '../src/db/schema/appointments.js';
import { businesses, users } from '../src/db/schema/auth.js';
import { clients } from '../src/db/schema/clients.js';
import { professionals } from '../src/db/schema/professional.js';
import { services } from '../src/db/schema/services.js';
import { stockMovements } from '../src/db/schema/stock.js';
import { appointmentsRouter } from '../src/routes/appointments.js';
import { productsRouter } from '../src/routes/products.js';
import { worksRouter } from '../src/routes/works.js';
import { requestAs } from './requestAs.js';

vi.mock('../src/storage/storage.js', () => ({ removeImage: vi.fn(), signedUrls: async () => new Map() }));

const adminPool = new Pool({ connectionString: inject('testAdminUrl') });
const admin = drizzle(adminPool);

const A = 'supplies-a';
const B = 'supplies-b';
const OWNER = 'supplies-owner';
const BEA_USER = 'supplies-bea';
const [ana, bea, juli, cut] = Array.from({ length: 4 }, () => crypto.randomUUID()) as [string, string, string, string];
const beatriz = { role: 'professional', userId: BEA_USER } as const;

const as =
    (router: Parameters<typeof requestAs>[1]) =>
    (method: string, path = '/', body?: object, ctx: Partial<Ctx> = {}) =>
        requestAs({ businessId: A, userId: OWNER, ...ctx }, router, method, path, body);
const api = as(appointmentsRouter);
const productsApi = as(productsRouter);
const worksApi = as(worksRouter);

const clean = async () => {
    await admin.delete(businesses).where(inArray(businesses.id, [A, B]));
    await admin.delete(users).where(inArray(users.id, [OWNER, BEA_USER]));
};
let esmalte: string;
let agua: string;
beforeEach(async () => {
    await clean();
    await admin.insert(users).values(
        [OWNER, BEA_USER].map((id) => ({ id, name: id, email: `${id}@correo.example`, emailVerified: true })),
    );
    await admin.insert(businesses).values([A, B].map((id) => ({ id, name: id, slug: id, createdAt: new Date() })));
    await admin.insert(clients).values({
        businessId: A, id: juli, name: 'Julieta Sosa', customValues: {}, acceptsReminders: false, isArchived: false,
    });
    await admin.insert(services).values({
        businessId: A, id: cut, name: 'Corte', durationMinutes: 60, price: 15000, isActive: true, isBookableOnline: false,
    });
    await admin.insert(professionals).values([
        { businessId: A, id: ana, name: 'Ana Ríos', isActive: true },
        { businessId: A, id: bea, name: 'Beatriz Luna', isActive: true, userId: BEA_USER },
    ]);
    esmalte = await product({ tracking: 'container', name: 'Esmalte', quantity: 3, openQuantity: 2, stockMin: null });
    agua = await product({ tracking: 'amount', name: 'Agua', unit: 'ml', quantity: 100, stockMin: null });
});
afterAll(async () => {
    await clean();
    await adminPool.end();
    await pool.end();
});

async function product(values: object, ctx: Partial<Ctx> = {}) {
    const { status, body } = await productsApi('POST', '/', values, ctx);
    expect(status).toBe(201);
    return body.id as string;
}
async function stock(id: string) {
    const { stock, openCount } = (await productsApi('GET', `/${id}`)).body as ProductView;
    return [stock, openCount];
}
const uses = () => admin.select().from(stockMovements).where(eq(stockMovements.kind, 'use')).orderBy(stockMovements.createdAt);

/** Un turno confirmado del 4 de enero de 2027, con un servicio de una hora para cada persona. */
async function appointment(team = [ana], source: 'panel' | 'past' = 'panel') {
    const id = crypto.randomUUID();
    const at = (hour: number) => new Date(`2027-01-04T${String(hour).padStart(2, '0')}:00:00-03:00`);
    // Termina a las 22: en UTC ya es otro día.
    const first = 22 - team.length;
    await admin.insert(appointments).values({
        businessId: A, id, clientId: juli, status: 'confirmed', source, startAt: at(first), endAt: at(22),
    });
    const itemIds = team.map(() => crypto.randomUUID());
    await admin.insert(appointmentItems).values(
        team.map((professionalId, i) => ({
            businessId: A, id: itemIds[i]!, appointmentId: id, professionalId, serviceId: cut, price: 15000,
            startAt: at(first + i), endAt: at(first + i + 1),
        })),
    );
    return { id, itemIds };
}
type Turn = { id: string; itemIds: string[] };
type WorkInput = { id?: string; itemIds: string[]; supplies?: SupplyInput[] };
const complete = ({ id, itemIds }: Turn, works: WorkInput[], ctx: Partial<Ctx> = {}) =>
    api('PUT', `/${id}/completion`, {
        items: itemIds.map((itemId) => ({ id: itemId, price: 15000 })),
        works: works.map((work) => ({ notes: null, ...work })),
    }, ctx);

/** Lo completa con un solo trabajo, o corrige ese. */
async function use(turn: Turn, supplies?: SupplyInput[]) {
    const saved = (await api('GET', `/${turn.id}`)).body.works as { id: string }[];
    const { status, body } = await complete(turn, [{ id: saved[0]?.id, itemIds: turn.itemIds, supplies }]);
    expect(status, JSON.stringify(body)).toBe(200);
    return (body as AppointmentView).works![0]!.supplies;
}
const container = (used: 'new' | 'open', isFinished = false, id?: string) => ({ id, productId: esmalte, used, isFinished });
const ml = (quantity: number, id?: string) => ({ id, productId: agua, quantity });

describe('insumos usados al completar', () => {
    it.each([
        ['uno nuevo, quedó empezado', container('new'), [2, 3]],
        ['uno nuevo, se terminó', container('new', true), [2, 2]],
        ['uno empezado', container('open'), [3, 2]],
        ['uno empezado, se terminó', container('open', true), [3, 1]],
    ])('%s', async (_, { used, isFinished }, expected) => {
        const turn = await appointment();
        const supplies = await use(turn, [container(used, isFinished)]);
        expect(await stock(esmalte)).toEqual(expected);
        expect(supplies).toEqual([
            {
                id: expect.any(String),
                product: { id: esmalte, name: 'Esmalte', tracking: 'container', unit: null, stock: expected[0], openCount: expected[1] },
                used,
                isFinished,
                quantity: null,
            },
        ]);
        expect((await worksApi('GET')).body.items[0].supplies).toEqual(supplies);
    });

    it('por cantidad descuenta el número, con la fecha del turno', async () => {
        const [supply] = await use(await appointment(), [ml(60.5)]);
        expect(await stock(agua)).toEqual([39.5, 0]);
        expect(supply).toMatchObject({ used: null, isFinished: false, quantity: 60.5, product: { unit: 'ml', stock: 39.5 } });
        expect(await uses()).toMatchObject([{ quantity: -60.5, openQuantity: 0, occurredOn: '2027-01-04', createdBy: OWNER }]);
    });

    it('guardar de nuevo sin cambios, o sin nombrarlos, no descuenta otra vez', async () => {
        const turn = await appointment();
        const saved = await use(turn, [container('new'), ml(60)]);
        expect(await use(turn, saved.map(again))).toEqual(saved);
        expect(await use(turn)).toEqual(saved);
        expect(await uses()).toHaveLength(2);
        expect([await stock(esmalte), await stock(agua)]).toEqual([[2, 3], [40, 0]]);
    });

    it('corregirlo revierte el anterior y anota el nuevo; sacarlo devuelve el stock', async () => {
        const turn = await appointment();
        const [supply] = await use(turn, [ml(60)]);
        const [corrected] = await use(turn, [ml(50, supply!.id)]);
        expect(await stock(agua)).toEqual([50, 0]);
        expect((await uses()).map(({ quantity, reversesId }) => [quantity, reversesId])).toEqual([[-60, null], [60, supply!.id], [-50, null]]);
        expect(corrected).toMatchObject({ quantity: 50 });
        expect(await use(turn, [])).toEqual([]);
        expect(await stock(agua)).toEqual([100, 0]);
    });

    it('el mismo dos veces: se terminó uno y se abrió otro', async () => {
        expect(await use(await appointment(), [container('open', true), container('new')])).toHaveLength(2);
        expect(await stock(esmalte)).toEqual([2, 2]);
    });

    it('al separar y juntar trabajos los siguen, sin descontarse de nuevo', async () => {
        const turn = await appointment([ana, ana]);
        const [first, second] = turn.itemIds as [string, string];
        const saved = await use(turn, [container('new'), ml(10)]);
        const [polish, water] = saved.map(again) as [SupplyInput, SupplyInput];
        const [work] = (await api('GET', `/${turn.id}`)).body.works;

        const { body: split } = await complete(turn, [
            { id: work.id, itemIds: [first], supplies: [polish] },
            { itemIds: [second], supplies: [water] },
        ]);
        expect(split.works.map(({ supplies }: { supplies: SupplyView[] }) => supplies.map(({ product }) => product.name))).toEqual([['Esmalte'], ['Agua']]);

        // Queda el segundo: lo del primero, que ya no está, pasa a él aunque nadie lo nombre.
        const { body: joined } = await complete(turn, [{ id: split.works[1].id, itemIds: turn.itemIds }]);
        expect(joined.works).toHaveLength(1);
        expect(joined.works[0].supplies.map(({ product }: SupplyView) => product.name).sort()).toEqual(['Agua', 'Esmalte']);
        expect(await uses()).toHaveLength(2);
        expect([await stock(esmalte), await stock(agua)]).toEqual([[2, 3], [90, 0]]);
    });

    it('al borrar un trabajo por juntarlo, lo corregido ahí no se pierde del historial', async () => {
        const turn = await appointment([ana, ana]);
        const [first, second] = turn.itemIds as [string, string];
        const { body } = await complete(turn, [{ itemIds: [first] }, { itemIds: [second], supplies: [ml(10)] }]);
        const joined = await complete(turn, [{ id: body.works[0].id, itemIds: turn.itemIds, supplies: [] }]);
        expect(joined.status).toBe(200);
        expect(await stock(agua)).toEqual([100, 0]);
        expect((await uses()).map(({ workId }) => workId)).toEqual([body.works[0].id, body.works[0].id]);
    });

    it('usar más de lo que hay deja el stock en negativo', async () => {
        await use(await appointment(), [ml(150)]);
        expect(await stock(agua)).toEqual([-50, 0]);
    });

    it('rechaza lo que no corresponde, sin completar el turno', async () => {
        const turn = await appointment();
        const other = await use(await appointment(), [ml(1)]);
        const foreign = await product({ tracking: 'amount', name: 'Ajeno', unit: 'ml', quantity: 9, stockMin: null }, { businessId: B });
        const inactive = await product({ tracking: 'amount', name: 'Viejo', unit: 'ml', quantity: 9, stockMin: null });
        await productsApi('PATCH', `/${inactive}`, { isActive: false });
        const send = async (supply: object) => (await complete(turn, [{ itemIds: turn.itemIds, supplies: [supply as SupplyInput] }])).status;
        expect(await send({ productId: agua, used: 'new', isFinished: false })).toBe(400);
        expect(await send({ productId: esmalte, quantity: 1 })).toBe(400);
        expect(await send(ml(0))).toBe(400);
        expect(await send(ml(1, other[0]!.id))).toBe(400);
        expect(await send({ productId: foreign, quantity: 1 })).toBe(409);
        expect(await send({ productId: inactive, quantity: 1 })).toBe(409);
        expect((await api('GET', `/${turn.id}`)).body.status).toBe('confirmed');
        expect(await stock(agua)).toEqual([99, 0]);
        const past = await appointment([ana], 'past');
        expect((await complete(past, [{ itemIds: past.itemIds, supplies: [ml(1)] }])).status).toBe(400);
    });

    it('uno que se desactivó después se conserva y se puede corregir', async () => {
        const turn = await appointment();
        const [supply] = await use(turn, [ml(10)]);
        await productsApi('PATCH', `/${agua}`, { isActive: false });
        await use(turn, [again(supply!)]);
        await use(turn, [ml(5, supply!.id)]);
        expect(await stock(agua)).toEqual([95, 0]);
    });

    it('dos turnos a la vez con los mismos insumos descuentan los dos', async () => {
        const turns = [await appointment(), await appointment()];
        await Promise.all([use(turns[0]!, [ml(10), container('new')]), use(turns[1]!, [container('new'), ml(10)])]);
        expect([await stock(esmalte), await stock(agua)]).toEqual([[1, 4], [80, 0]]);
    });

    it('una profesional los anota en sus turnos y no en los ajenos', async () => {
        const own = await appointment([bea]);
        expect((await complete(own, [{ itemIds: own.itemIds, supplies: [ml(10)] }], beatriz)).body.works[0].supplies).toHaveLength(1);
        const shared = await appointment([ana, bea]);
        expect((await complete(shared, [{ itemIds: shared.itemIds, supplies: [ml(10)] }], beatriz)).status).toBe(403);
        expect(await stock(agua)).toEqual([90, 0]);
    });
});

const setStatus = (id: string, status: string) => api('PUT', `/${id}/status`, { status, confirm: true });

it('calcula lo que va a quedar igual que como queda, sin contar dos veces lo guardado', async () => {
    const turn = await appointment();
    const saved = await use(turn, [container('new'), ml(10.1)]);
    const next = [container('open', true, saved[0]!.id), container('new'), ml(20.2)];
    const expected = saved.map(({ product }) => stockAfter(product, saved, next));
    await use(turn, next);
    expect(expected.map(({ stock, openCount }) => [stock, openCount])).toEqual([await stock(esmalte), await stock(agua)]);
});

describe('después de completar', () => {
    it('reabrir y completar de nuevo no descuenta dos veces', async () => {
        const turn = await appointment();
        const saved = await use(turn, [container('new'), ml(10)]);
        expect((await setStatus(turn.id, 'confirmed')).status).toBe(200);
        expect([await stock(esmalte), await stock(agua)]).toEqual([[2, 3], [90, 0]]);
        expect(await use(turn, saved.map(again))).toEqual(saved);
        expect(await uses()).toHaveLength(2);
    });

    it.each(['cancelled', 'absent'])('%s devuelve los insumos una sola vez, y al recuperarlo ya no están', async (status) => {
        const turn = await appointment();
        await use(turn, [container('open', true), container('new'), ml(10)]);
        await setStatus(turn.id, 'confirmed');
        expect((await setStatus(turn.id, status)).status).toBe(200);
        expect([await stock(esmalte), await stock(agua)]).toEqual([[3, 2], [100, 0]]);
        await setStatus(turn.id, 'confirmed');
        expect((await api('GET', `/${turn.id}`)).body.works[0].supplies).toEqual([]);
        await setStatus(turn.id, status);
        expect(await uses()).toHaveLength(6);
    });

    it('el historial dice en quién se usó', async () => {
        const turn = await appointment();
        const [supply] = await use(turn, [ml(60)]);
        await use(turn, [ml(50, supply!.id)]);
        const { items } = (await productsApi('GET', `/${agua}/movements/2027-01-04`)).body;
        expect(items).toMatchObject([
            { kind: 'use', quantity: -50, client: 'Julieta Sosa', isReversal: false, canVoid: false },
            { kind: 'use', quantity: -60, client: 'Julieta Sosa' },
        ]);
        expect((await productsApi('GET', `/${agua}/movements`)).body.items).toContainEqual(
            expect.objectContaining({ kind: 'use', quantity: 60, isReversal: true, client: 'Julieta Sosa' }),
        );
        expect((await productsApi('DELETE', `/${agua}`)).body).toEqual({ code: 'product_in_use' });
    });

    it('el rendimiento aparece desde 3 terminados y no cuenta lo corregido', async () => {
        const averageUses = async (ctx: Partial<Ctx> = {}) => (await productsApi('GET', `/${esmalte}`, undefined, ctx)).body.averageUses;
        const finished = [container('open', true), container('open', true), container('new', true)];
        for (const supply of finished.slice(0, 2)) await use(await appointment(), [supply]);
        for (let i = 0; i < 5; i++) await use(await appointment(), [container('open')]);
        const corrected = await appointment();
        const [supply] = await use(corrected, [container('open', true)]);
        expect(await averageUses()).toBe(3);
        await use(corrected, [container('open', false, supply!.id)]);
        expect(await averageUses()).toBeNull();
        // En el mismo trabajo se terminó uno y se siguió con otro: cuenta una vez.
        await use(await appointment(), [finished[2]!, container('open')]);
        expect(await averageUses(beatriz)).toBe(3);
        expect((await productsApi('GET', `/${agua}`)).body.averageUses).toBeNull();
    });
});
