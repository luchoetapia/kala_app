import {
    APPOINTMENT_STATUSES,
    appointmentsQuerySchema,
    canChangeStatus,
    chainItems,
    createAppointmentSchema,
    fitsSchedule,
    localMoment,
} from '@kala_app/shared';
import { expect, it } from 'vitest';

const BA = 'America/Argentina/Buenos_Aires';
const at = (iso: string) => new Date(`${iso}-03:00`);
const slot = (weekday: number, startTime: string, endTime: string) => ({ weekday, startTime, endTime });

it('usa el día del negocio, no el de UTC', () => {
    expect(localMoment(at('2027-01-04T21:30:00'), BA)).toEqual({ date: '2027-01-04', weekday: 1, time: '21:30' });
    expect(localMoment(at('2027-01-10T00:00:00'), BA)).toEqual({ date: '2027-01-10', weekday: 7, time: '00:00' });
});

it.each([
    ['sin horarios', [], '03:00', '04:00', true],
    ['adentro', [slot(1, '09:00', '13:00')], '09:00', '13:00', true],
    ['se pasa', [slot(1, '09:00', '13:00')], '12:30', '13:30', false],
    ['empieza antes', [slot(1, '09:00', '13:00')], '08:30', '09:30', false],
    ['franjas pegadas', [slot(1, '13:00', '18:00'), slot(1, '09:00', '13:00')], '12:30', '13:30', true],
    ['horario cortado', [slot(1, '09:00', '13:00'), slot(1, '14:00', '18:00')], '12:30', '14:30', false],
    ['otro día', [slot(2, '09:00', '13:00')], '10:00', '11:00', false],
    ['de noche', [slot(1, '20:00', '23:00')], '21:30', '22:30', true],
])('horario: %s', (_, slots, from, to, fits) => {
    expect(fitsSchedule(slots, at(`2027-01-04T${from}:00`), at(`2027-01-04T${to}:00`), BA)).toBe(fits);
});

it('pasada la medianoche queda fuera de horario', () => {
    expect(fitsSchedule([slot(1, '20:00', '23:59')], at('2027-01-04T23:00:00'), at('2027-01-05T00:30:00'), BA)).toBe(false);
});

it('encadena los servicios desde la hora del turno', () => {
    const chained = chainItems(at('2027-01-04T10:00:00'), [{ durationMinutes: 120 }, { durationMinutes: 45 }]);
    expect(chained.map(({ startAt, endAt }) => [startAt, endAt])).toEqual([
        [at('2027-01-04T10:00:00'), at('2027-01-04T12:00:00')],
        [at('2027-01-04T12:00:00'), at('2027-01-04T12:45:00')],
    ]);
});

it('solo permite los cambios de estado del diseño', () => {
    const allowed = APPOINTMENT_STATUSES.flatMap((from) =>
        APPOINTMENT_STATUSES.filter((to) => canChangeStatus(from, to)).map((to) => `${from}>${to}`),
    );
    expect(allowed).toEqual([
        'pending>confirmed', 'pending>completed', 'pending>cancelled', 'pending>absent',
        'confirmed>completed', 'confirmed>cancelled', 'confirmed>absent',
        'completed>confirmed', 'cancelled>confirmed', 'absent>confirmed',
    ]);
});

it('un turno nace sin confirmar y necesita algún servicio', () => {
    const values = {
        clientId: crypto.randomUUID(),
        startAt: '2027-01-04T12:00:00Z',
        items: [{ serviceId: crypto.randomUUID(), professionalId: crypto.randomUUID() }],
    };
    expect(createAppointmentSchema.parse(values)).toMatchObject({ status: 'pending', notes: null, confirm: false });
    expect(createAppointmentSchema.safeParse({ ...values, items: [] }).success).toBe(false);
    expect(createAppointmentSchema.safeParse({ ...values, status: 'completed' }).success).toBe(false);
    expect(createAppointmentSchema.safeParse({ ...values, items: [{ ...values.items[0], durationMinutes: 0 }] }).success).toBe(false);
});

it('el rango va de menor a mayor y hasta 45 días', () => {
    const ok = (from: string, to: string) => appointmentsQuerySchema.safeParse({ from, to }).success;
    expect(ok('2027-01-01T03:00:00Z', '2027-02-15T03:00:00Z')).toBe(true);
    expect(ok('2027-01-01T03:00:00Z', '2027-02-15T03:00:01Z')).toBe(false);
    expect(ok('2027-01-02T03:00:00Z', '2027-01-02T03:00:00Z')).toBe(false);
});
