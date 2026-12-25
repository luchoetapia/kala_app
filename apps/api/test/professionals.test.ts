import { timeOffSchema } from '@kala_app/shared';
import { describe, expect, it } from 'vitest';

import { Professional } from '../src/professionals/models/Professional.js';
import { ProfessionalSchedule } from '../src/professionals/models/ProfessionalSchedule.js';
import { TimeOff } from '../src/professionals/models/TimeOff.js';

const slot = (weekday: number, startTime: string, endTime: string) => ({ weekday, startTime, endTime });

describe('Professional', () => {
    const values = { name: 'Ana', phone: null, commissionPct: null, isActive: true };

    it('conserva la foto al editar los datos, y no deja cambiarla por ahí', () => {
        const ana = Professional.create(values).withPhoto('negocio/ana.webp');
        const changes = { name: 'Ana Paz', photoPath: 'otro-negocio/foto.webp' };
        expect(ana.edit(changes)).toEqual({ ...ana, name: 'Ana Paz' });
        expect(ana.withPhoto(null).photoPath).toBeNull();
    });
});

describe('ProfessionalSchedule', () => {
    it('acepta horario cortado, franjas pegadas y la misma hora en otro día', () => {
        const slots = [slot(2, '16:00', '20:00'), slot(2, '09:00', '13:00'), slot(2, '13:00', '14:00'), slot(3, '09:00', '13:00')];
        expect(ProfessionalSchedule.create('ana', slots).slots).toEqual(slots);
    });

    it.each([
        ['franjas que se pisan', [slot(2, '09:00', '13:00'), slot(3, '09:00', '13:00'), slot(2, '12:00', '15:00')]],
        ['una franja dentro de otra', [slot(2, '09:00', '18:00'), slot(2, '10:00', '11:00')]],
        ['fin antes del inicio', [slot(2, '13:00', '09:00')]],
        ['día inexistente', [slot(0, '09:00', '13:00')]],
        ['hora mal escrita', [slot(2, '9:00', '13:00')]],
    ])('rechaza %s', (_case, slots) => {
        expect(() => ProfessionalSchedule.create('ana', slots)).toThrow();
    });
});

describe('TimeOff', () => {
    const holiday = {
        professionalId: null,
        startAt: new Date('2027-03-24T00:00:00-03:00'),
        endAt: new Date('2027-03-25T00:00:00-03:00'),
        reason: 'Feriado',
    };

    it('edita solo lo que cambia y conserva el id', () => {
        const timeOff = TimeOff.create(holiday);
        expect(timeOff.edit({ reason: null })).toEqual({ ...timeOff, reason: null });
    });

    it('no deja que termine antes de empezar, tampoco al editar', () => {
        expect(() => TimeOff.create({ ...holiday, endAt: holiday.startAt })).toThrow();
        expect(() => TimeOff.create(holiday).edit({ startAt: new Date('2027-03-26T00:00:00-03:00') })).toThrow();
    });

    it('lee las fechas que llegan por JSON', () => {
        expect(timeOffSchema.parse(JSON.parse(JSON.stringify(holiday)))).toEqual(holiday);
    });
});
