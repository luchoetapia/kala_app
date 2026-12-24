import assert from 'node:assert/strict'
import { test } from 'node:test'

import { formatDate, formatDuration, formatMoney, formatTime, parseMoney } from '../src/common/helpers/format.ts'

const BUENOS_AIRES = 'America/Argentina/Buenos_Aires'

test('formatMoney', () => {
  assert.equal(formatMoney(45000), '$45.000')
  assert.equal(formatMoney(1234.5), '$1.234,50')
  assert.equal(formatMoney(-10000), '-$10.000')
  assert.equal(formatMoney(0), '$0')
})

test('parseMoney entiende cómo se escribe un precio y rechaza lo dudoso', () => {
  for (const [text, amount] of [['45000', 45000], ['45.000', 45000], ['$ 1.234,50', 1234.5], ['1234.50', 1234.5], ['0', 0]] as const) {
    assert.equal(parseMoney(text), amount)
  }
  for (const text of ['', 'gratis', '-5', '1.23.456', '4.5000', '10,123']) assert.equal(parseMoney(text), NaN)
  assert.equal(parseMoney(formatMoney(1234567.8)), 1234567.8)
})

test('formatDuration', () => {
  assert.deepEqual([45, 60, 90, 1440].map(formatDuration), ['45 min', '1 h', '1 h 30 min', '24 h'])
})

test('formatDate', () => {
  const date = new Date('2027-01-05T13:30:00Z')
  assert.equal(formatDate(date, BUENOS_AIRES), '05/01/2027')
  assert.equal(formatDate(date, BUENOS_AIRES, 'short'), 'mar 5')
  assert.equal(formatDate(date, BUENOS_AIRES, 'long'), 'martes 5 de enero')
})

test('usa la zona horaria del negocio', () => {
  const date = new Date('2027-01-06T02:05:00Z')
  assert.equal(formatDate(date, BUENOS_AIRES, 'short'), 'mar 5')
  assert.equal(formatTime(date, BUENOS_AIRES), '23:05')
  assert.equal(formatTime(date, 'America/Montevideo'), '23:05')
  assert.equal(formatTime(date, 'Europe/Madrid'), '03:05')
})

test('la medianoche es 00, no 24', () => {
  assert.equal(formatTime(new Date('2027-01-05T03:00:00Z'), BUENOS_AIRES), '00:00')
})
