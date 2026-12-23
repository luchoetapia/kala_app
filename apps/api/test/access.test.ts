import { catalogItemSchema, resolveAccess } from '@kala_app/shared';
import { describe, expect, it } from 'vitest';

import { AccessError, assertFeature, assertWithinLimit, assertWritable } from '../src/access/assert.js';

const now = new Date('2026-12-23T12:00:00Z');
const past = new Date('2026-12-22T12:00:00Z');
const future = new Date('2026-12-24T12:00:00Z');

const catalog: { key: string; features: string[]; limits: Record<string, number> }[] = [
    { key: 'esencial', features: [], limits: { professionals: 2 } },
    { key: 'pro', features: ['online_booking', 'whatsapp_reminders'], limits: { professionals: 5, reminders: 100 } },
    { key: 'mcp', features: ['mcp'], limits: {} },
    { key: 'reminders_100', features: ['whatsapp_reminders'], limits: { reminders: 100 } },
    { key: 'futuro', features: ['teletransporte'], limits: { viajes: 3 } },
];

const plan = (planKey: string, fullAccessUntil: Date | null = null) => ({ planKey, fullAccessUntil });
const addon = (addonKey: string, extra: { quantity?: number; startsAt?: Date; endsAt?: Date | null } = {}) => ({
    addonKey,
    quantity: 1,
    startsAt: past,
    endsAt: null,
    ...extra,
});
const resolve = (subscription: ReturnType<typeof plan> | undefined, addons: ReturnType<typeof addon>[] = []) =>
    resolveAccess({ subscription, addons, catalog, now });

describe('resolveAccess', () => {
    it('una herramienta suelta se suma al plan', () => {
        expect(resolve(plan('esencial')).features).toEqual([]);
        expect(resolve(plan('esencial'), [addon('mcp')]).features).toEqual(['mcp']);
    });

    it('una herramienta suelta solo cuenta entre su inicio y su fin', () => {
        const features = (extra: Parameters<typeof addon>[1]) =>
            resolve(plan('esencial'), [addon('mcp', extra)]).features;
        expect(features({ endsAt: future })).toEqual(['mcp']);
        expect(features({ startsAt: now })).toEqual(['mcp']);
        expect(features({ endsAt: past })).toEqual([]);
        expect(features({ endsAt: now })).toEqual([]);
        expect(features({ startsAt: future })).toEqual([]);
    });

    it('los cupos se suman según la cantidad', () => {
        const { limits, features } = resolve(plan('pro'), [addon('reminders_100', { quantity: 2 })]);
        expect(limits).toEqual({ professionals: 5, reminders: 300, ai_messages: 0 });
        expect(features).toEqual(['online_booking', 'whatsapp_reminders']);
    });

    it('al vencer queda en solo lectura, sin perder las herramientas', () => {
        expect(resolve(plan('pro')).readOnly).toBe(false);
        expect(resolve(plan('pro', future)).readOnly).toBe(false);
        expect(resolve(plan('pro', now)).readOnly).toBe(true);
        expect(resolve(plan('pro', past))).toMatchObject({
            readOnly: true,
            features: ['online_booking', 'whatsapp_reminders'],
        });
    });

    it('sin suscripción no habilita nada, aunque haya herramientas sueltas', () => {
        expect(resolve(undefined, [addon('mcp')])).toEqual({
            features: [],
            limits: { professionals: 0, reminders: 0, ai_messages: 0 },
            readOnly: true,
            unknownKeys: [],
        });
    });

    it('lo que el código no conoce no habilita nada y se informa', () => {
        const access = resolve(plan('esencial'), [addon('futuro'), addon('borrado')]);
        expect(access.features).toEqual([]);
        expect(access.limits).toEqual({ professionals: 2, reminders: 0, ai_messages: 0 });
        expect(access.unknownKeys).toEqual(['teletransporte', 'viajes', 'borrado']);
    });
});

describe('controles', () => {
    const ctx = { access: resolve(plan('esencial', past)) };

    it('assertFeature', () => {
        expect(() => assertFeature(ctx, 'mcp')).toThrow(
            expect.objectContaining({ code: 'feature_not_available', details: { feature: 'mcp' } }),
        );
        expect(() => assertFeature({ access: resolve(plan('esencial'), [addon('mcp')]) }, 'mcp')).not.toThrow();
    });

    it('assertWritable', () => {
        expect(() => assertWritable(ctx)).toThrow(expect.objectContaining({ code: 'read_only' }));
        expect(() => assertWritable({ access: resolve(plan('esencial')) })).not.toThrow();
    });

    it('assertWithinLimit deja llegar al tope y no pasarlo', () => {
        expect(() => assertWithinLimit(ctx, 'professionals', 1)).not.toThrow();
        expect(() => assertWithinLimit(ctx, 'professionals', 2)).toThrow(AccessError);
        expect(() => assertWithinLimit(ctx, 'reminders', 0)).toThrow(
            expect.objectContaining({ code: 'limit_reached', details: { limit: 'reminders', max: 0 } }),
        );
    });
});

describe('catalogItemSchema', () => {
    const valid = { key: 'reminders_100', type: 'addon', name: '100 recordatorios', features: ['mcp'], limits: { reminders: 100 } };

    it('acepta un ítem válido', () => {
        expect(catalogItemSchema.parse(valid)).toEqual({ ...valid, forSale: true });
    });

    it.each([
        ['herramienta desconocida', { features: ['teletransporte'] }],
        ['cupo desconocido', { limits: { viajes: 3 } }],
        ['cupo negativo', { limits: { reminders: -1 } }],
        ['cupo con decimales', { limits: { reminders: 1.5 } }],
        ['tipo desconocido', { type: 'regalo' }],
        ['clave con espacios', { key: 'plan pro' }],
        ['nombre vacío', { name: ' ' }],
    ])('rechaza: %s', (_, change) => {
        expect(catalogItemSchema.safeParse({ ...valid, ...change }).success).toBe(false);
    });
});
