import assert from 'node:assert/strict'
import { test } from 'node:test'

import { timeOffDates, timeOffNotice } from '../src/panel/professionals/timeOffLabel.ts'

const TZ = 'America/Argentina/Buenos_Aires'
const timeOff = (startAt: string, endAt: string, reason: string | null = null) => ({
  id: 'x',
  startAt: `${startAt}:00-03:00`,
  endAt: `${endAt}:00-03:00`,
  reason,
})

test('dice los días sin contar el fin, que ya está libre', () => {
  const dates = (start: string, end: string) => timeOffDates(timeOff(start, end), TZ)
  assert.equal(dates('2026-12-28T00:00', '2026-12-31T00:00'), 'del lunes 28 al miércoles 30 de diciembre')
  assert.equal(dates('2026-12-28T00:00', '2027-01-09T00:00'), 'del lunes 28 de diciembre al viernes 8 de enero')
  assert.equal(dates('2027-01-05T00:00', '2027-01-06T00:00'), 'el martes 5 de enero')
  assert.equal(dates('2027-01-05T14:00', '2027-01-05T17:00'), 'el martes 5 de enero, de 14:00 a 17:00')
})

test('avisa solo la actual o la de los próximos 7 días', () => {
  const now = Date.parse('2026-12-25T18:00:00-03:00')
  const notice = (start: string, end: string, reason?: string) => timeOffNotice(timeOff(start, end, reason), TZ, now)
  assert.equal(
    notice('2026-12-28T00:00', '2026-12-31T00:00', 'vacaciones'),
    'Va a estar ausente del lunes 28 al miércoles 30 de diciembre. Motivo: vacaciones.',
  )
  assert.equal(notice('2026-12-24T00:00', '2026-12-27T00:00'), 'Está ausente hasta el sábado 26 de diciembre inclusive.')
  assert.equal(notice('2026-12-20T00:00', '2026-12-25T00:00'), null)
  assert.equal(notice('2027-01-10T00:00', '2027-01-11T00:00'), null)
})
