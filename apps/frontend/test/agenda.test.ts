import assert from 'node:assert/strict'
import { test } from 'node:test'

import { closedSpans, hoursLabel, spanOn, visibleHours, weekOf, withLanes } from '../src/panel/appointments/agenda.ts'
import { conflictLabel, originLabel, servicesLabel, weekLabel } from '../src/panel/appointments/appointmentLabels.ts'

const TZ = 'America/Argentina/Buenos_Aires'
const TUESDAY = '2027-01-05'
const at = (time: string, day = '05') => `2027-01-${day}T${time}:00-03:00`
const slot = (startTime: string, endTime: string, weekday = 2) => ({ weekday, startTime, endTime })

test('spanOn corta en el día y descarta lo de otro', () => {
  assert.deepEqual(spanOn({ startAt: at('10:00'), endAt: at('10:45') }, TUESDAY, TZ), { start: 600, end: 645 })
  assert.deepEqual(spanOn({ startAt: at('23:00'), endAt: at('01:00', '06') }, TUESDAY, TZ), { start: 1380, end: 1440 })
  assert.deepEqual(spanOn({ startAt: at('23:00', '04'), endAt: at('01:00') }, TUESDAY, TZ), { start: 0, end: 60 })
  assert.equal(spanOn({ startAt: at('23:00', '04'), endAt: at('00:00') }, TUESDAY, TZ), null)
  assert.equal(spanOn({ startAt: at('10:00', '06'), endAt: at('11:00', '06') }, TUESDAY, TZ), null)
})

test('withLanes pone al lado solo los que se pisan', () => {
  const lanes = (spans: [number, number][]) =>
    withLanes(spans.map(([start, end]) => ({ start, end }))).map(({ lane, lanes }) => [lane, lanes])
  assert.deepEqual(lanes([[0, 60], [60, 90]]), [[0, 1], [0, 1]])
  assert.deepEqual(lanes([[0, 60], [30, 90], [60, 120], [120, 150]]), [[0, 2], [1, 2], [0, 2], [0, 1]])
  assert.deepEqual(lanes([[0, 100], [0, 20], [30, 40]]), [[0, 2], [1, 2], [1, 2]])
  assert.deepEqual(lanes([]), [])
})

test('horarios: lo cerrado, lo visible y cómo se lee', () => {
  const split = { schedule: [slot('14:00', '17:30'), slot('09:00', '13:00'), slot('07:00', '08:00', 3)] }
  assert.deepEqual(closedSpans(split, TUESDAY), [{ start: 0, end: 540 }, { start: 780, end: 840 }, { start: 1050, end: 1440 }])
  assert.equal(hoursLabel(split, TUESDAY), 'De 09:00 a 13:00 y de 14:00 a 17:30')
  assert.deepEqual(visibleHours([split], TUESDAY, []), { start: 540, end: 1080 })
  assert.deepEqual(visibleHours([split], TUESDAY, [{ start: 500, end: 1100 }]), { start: 480, end: 1140 })
  // Un día que no trabaja, todo cerrado; sin nada cargado no se sabe.
  assert.deepEqual(closedSpans(split, '2027-01-10'), [{ start: 0, end: 1440 }])
  assert.equal(hoursLabel(split, '2027-01-10'), 'No atiende')
  assert.deepEqual(closedSpans({ schedule: [] }, TUESDAY), [])
  assert.deepEqual(visibleHours([{ schedule: [] }], TUESDAY, []), { start: 540, end: 1140 })
})

test('etiquetas', () => {
  assert.equal(servicesLabel(['Color', 'Corte', 'Brushing']), 'Color, corte y brushing')
  assert.equal(weekLabel('2027-01-04', '2027-01-10'), 'Del 4 al 10 de enero')
  assert.equal(weekLabel('2026-12-28', '2027-01-03'), 'Del 28 de diciembre al 3 de enero')
  assert.deepEqual(weekOf('2026-12-28').at(-1), '2027-01-03')
  const origin = { createdAt: at('10:00', '02'), createdByName: 'Ana Ríos', source: 'panel' }
  assert.equal(originLabel(origin as never, TZ), 'Lo cargó Ana Ríos el 2 de enero, desde el panel.')
  assert.equal(originLabel({ ...origin, createdByName: null, source: 'walk_in' } as never, TZ), 'Atención sin turno previo. Se cargó el 2 de enero.')
})

test('conflictLabel explica cada choque', () => {
  const member = { id: 'a', name: 'Ana Ríos', photoUrl: null, timeOff: [], schedule: [slot('09:00', '18:00')] }
  const label = (conflict: object, day = TUESDAY) =>
    conflictLabel({ professionalId: 'a', startAt: at('17:30'), endAt: at('18:30'), ...conflict } as never, 'Ana Ríos', member, day, TZ)
  assert.deepEqual(label({ type: 'overlap', clientName: 'Paula Medina' }), {
    title: 'Ana Ríos ya tiene un turno',
    detail: 'Paula Medina, de 17:30 a 18:30.',
  })
  assert.deepEqual(label({ type: 'outside_schedule' }), {
    title: 'Queda fuera del horario de Ana Ríos',
    detail: 'Sería de 17:30 a 18:30. Atiende de 09:00 a 18:00.',
  })
  assert.equal(label({ type: 'outside_schedule' }, '2027-01-10').title, 'Ana Ríos no atiende los domingos')
  assert.equal(label({ type: 'outside_schedule' }, '2027-01-04').title, 'Ana Ríos no atiende los lunes')
  assert.deepEqual(label({ type: 'time_off', startAt: at('00:00', '04'), endAt: at('00:00', '09'), reason: 'Vacaciones' }), {
    title: 'Ana Ríos no está',
    detail: 'Ausente del lunes 4 al viernes 8 de enero. Motivo: Vacaciones.',
  })
})
