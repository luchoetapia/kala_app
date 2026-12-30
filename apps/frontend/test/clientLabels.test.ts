import assert from 'node:assert/strict'
import { test } from 'node:test'

import { birthdayLabel, customValueLabel, isBirthday, MONTHS } from '../src/panel/clients/clientLabels.ts'
import type { CustomField } from '../src/panel/clients/useCustomFields.ts'

const TZ = 'America/Argentina/Buenos_Aires'
const field = (type: CustomField['type'], extra: Partial<CustomField> = {}): CustomField => ({
  id: 'x',
  label: 'Campo',
  type,
  options: [],
  unit: null,
  isSensitive: false,
  isActive: true,
  ...extra,
})

test('cumpleaños', () => {
  assert.equal(birthdayLabel({ birthDay: 14, birthMonth: 3 }), '14 de marzo')
  assert.equal(birthdayLabel({ birthDay: 29, birthMonth: 2 }), '29 de febrero')
  assert.equal(birthdayLabel({ birthDay: null, birthMonth: null }), null)
  assert.deepEqual([MONTHS[0], MONTHS[11]], [{ value: '1', label: 'enero' }, { value: '12', label: 'diciembre' }])
})

test('cumple hoy según la fecha del negocio', () => {
  const now = new Date('2026-12-30T02:00:00Z')
  assert.equal(isBirthday({ birthDay: 29, birthMonth: 12 }, TZ, now), true)
  assert.equal(isBirthday({ birthDay: 30, birthMonth: 12 }, TZ, now), false)
  assert.equal(isBirthday({ birthDay: null, birthMonth: null }, TZ, now), false)
})

test('cada tipo de campo se lee como corresponde', () => {
  const options = [{ id: 'a', label: 'Látex' }, { id: 'b', label: 'Gel' }, { id: 'c', label: 'Acetona' }]
  assert.equal(customValueLabel(field('text'), '@ana'), '@ana')
  assert.equal(customValueLabel(field('number', { unit: 'mm' }), 12.5), '12,5 mm')
  assert.equal(customValueLabel(field('number'), 0), '0')
  assert.equal(customValueLabel(field('date'), '2026-12-29'), '29/12/2026')
  assert.equal(customValueLabel(field('time'), '14:30'), '14:30')
  assert.equal(customValueLabel(field('single_choice', { options }), 'b'), 'Gel')
  assert.equal(customValueLabel(field('multiple_choice', { options }), ['c', 'a']), 'Látex y Acetona')
})

test('sin responder no es un no', () => {
  assert.equal(customValueLabel(field('boolean'), false), 'No')
  assert.equal(customValueLabel(field('boolean'), undefined), null)
})
