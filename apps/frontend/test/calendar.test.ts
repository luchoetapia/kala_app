import assert from 'node:assert/strict'
import { test } from 'node:test'

import { addDays, addMonths, mondayOf, monthWeeks, parseDate, parseTime } from '../src/common/helpers/calendar.ts'

test('días, semanas y meses', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
  assert.equal(mondayOf('2027-01-10'), '2027-01-04')
  assert.equal(mondayOf('2027-01-04'), '2027-01-04')
  assert.equal(addMonths('2027-01-31', 1), '2027-02-28')
  assert.equal(addMonths('2027-01-15', -1), '2026-12-15')
  assert.equal(addMonths('2027-12-31', 2), '2028-02-29')
})

test('monthWeeks trae semanas enteras, de lunes a domingo', () => {
  const january = monthWeeks('2027-01-20')
  assert.equal(january[0][0], '2026-12-28')
  assert.equal(january.at(-1)!.at(-1), '2027-01-31')
  // Febrero de 2027 empieza un lunes y entra justo.
  assert.equal(monthWeeks('2027-02-10').length, 4)
  assert.equal(monthWeeks('2027-12-01').at(-1)![0], '2027-12-27')
})

test('parseDate', () => {
  const today = '2026-12-30'
  for (const [text, date] of [
    ['5/1/2027', '2027-01-05'],
    ['05-01-27', '2027-01-05'],
    ['5/1', '2027-01-05'],
    ['28/12', '2026-12-28'],
    ['31/2/2027', null],
    ['5/13', null],
    ['', null],
    ['mañana', null],
    ['5/1/202', null],
  ] as const) {
    assert.equal(parseDate(text, today), date, text)
  }
  assert.equal(parseDate('29/2', '2027-06-01'), '2028-02-29')
})

test('parseTime', () => {
  for (const [text, time] of [
    ['9', '09:00'],
    ['930', '09:30'],
    ['1430', '14:30'],
    ['9:05', '09:05'],
    ['9.30', '09:30'],
    ['24', null],
    ['9:75', null],
    ['', null],
    ['tarde', null],
  ] as const) {
    assert.equal(parseTime(text), time, text)
  }
})

test('para algo que ya pasó, el año que falta es el último', () => {
  assert.equal(parseDate('10/3', '2026-12-30'), '2027-03-10')
  assert.equal(parseDate('10/3', '2026-12-30', true), '2026-03-10')
  assert.equal(parseDate('30/12', '2026-12-30', true), '2026-12-30')
  assert.equal(parseDate('31/12', '2026-12-30', true), '2025-12-31')
})
