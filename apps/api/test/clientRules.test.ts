import { clientSchema, customFieldSchema, customValuesSchema, type FieldType, formatPhone, normalizePhone } from '@kala_app/shared';
import { describe, expect, it } from 'vitest';

const [A, B] = [crypto.randomUUID(), crypto.randomUUID()];
const options = [{ id: A, label: 'Látex' }, { id: B, label: 'Acrílico' }];

describe('teléfono', () => {
    it.each([
        ['11 5555-0101', '+5491155550101', '11 5555-0101'],
        ['011 15 5555-0101', '+5491155550101', '11 5555-0101'],
        ['+54 9 11 5555-0101', '+5491155550101', '11 5555-0101'],
        ['+54 11 5555-0101', '+5491155550101', '11 5555-0101'],
        ['(0351) 15 555-0101', '+5493515550101', '351 555-0101'],
        ['02954 15 55-0101', '+5492954550101', '2954 55-0101'],
        ['+598 94 555 010', '+59894555010', '+59894555010'],
    ])('%s se guarda como %s y se ve %s', (text, stored, shown) => {
        expect(normalizePhone(text)).toBe(stored);
        expect(normalizePhone(stored)).toBe(stored);
        expect(formatPhone(stored)).toBe(shown);
        expect(normalizePhone(shown)).toBe(stored);
    });

    it.each(['5555', '', '11 5555-01012', '+1', 'Ana 11 5555-0101'])('rechaza: "%s"', (text) => {
        expect(normalizePhone(text)).toBeNull();
    });
});

describe('cliente', () => {
    const client = {
        name: 'Ana',
        phone: null,
        email: null,
        birthDay: null,
        birthMonth: null,
        notes: null,
        acceptsReminders: false,
        isArchived: false,
    };
    it.each([[29, 2, true], [31, 4, false], [30, 2, false], [31, 12, true], [5, null, false], [null, 5, false], [0, 1, false]])(
        'cumpleaños %s/%s: %s',
        (birthDay, birthMonth, valid) => {
            const result = clientSchema.safeParse({ ...client, birthDay, birthMonth });
            expect(result.success).toBe(valid);
            if (!valid) expect(result.error!.issues[0]!.path).toEqual(['birthDay']);
        },
    );
});

describe('campo propio', () => {
    const field = { label: 'Largo', type: 'number', options: [], unit: 'mm', isSensitive: false, isActive: true };
    const choice = { ...field, type: 'single_choice', unit: null, options };
    it.each([
        ['número con unidad', field, true],
        ['lista con dos opciones', choice, true],
        ['lista con una opción', { ...choice, options: options.slice(1) }, false],
        ['opciones repetidas', { ...choice, options: [options[0], options[0]] }, false],
        ['texto con opciones', { ...field, type: 'text', unit: null, options }, false],
        ['texto con unidad', { ...field, type: 'text' }, false],
    ])('%s: válido %s', (_, values, valid) => {
        expect(customFieldSchema.safeParse(values).success).toBe(valid);
    });
});

describe('valores de campos propios', () => {
    const schema = (type: FieldType, isActive = true) => customValuesSchema([{ id: 'f', type, options, isActive }]);
    const valid: [FieldType, unknown[], unknown[]][] = [
        ['text', ['Hola'], ['', 5]],
        ['number', [12.5, 0], ['12', NaN]],
        ['date', ['2026-12-29'], ['2026-02-30', '29/12/2026']],
        ['time', ['14:30'], ['25:00', '14:30:10']],
        ['boolean', [false, true], ['no']],
        ['single_choice', [A], ['Látex', [A]]],
        ['multiple_choice', [[A, B]], [[], [A, A], A]],
    ];
    it.each(valid)('%s', (type, good, bad) => {
        for (const value of [...good, null, undefined]) expect(schema(type).safeParse({ f: value }).success).toBe(true);
        for (const value of bad) expect(schema(type).safeParse({ f: value }).success).toBe(false);
    });

    it('rechaza campos que no existen o están desactivados', () => {
        expect(schema('text').safeParse({ otro: 'x' }).success).toBe(false);
        expect(schema('text', false).safeParse({ f: 'x' }).success).toBe(false);
    });
});
