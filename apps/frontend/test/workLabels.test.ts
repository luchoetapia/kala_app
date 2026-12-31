import assert from 'node:assert/strict'
import { test } from 'node:test'

import { photoDownloadUrl, photoFileName, photoTag } from '../src/panel/appointments/appointmentLabels.ts'
import type { CompletedWork } from '../src/panel/works/useWorks.ts'
import { byMonth, chargedLabel, coverPhotos, teamLabel } from '../src/panel/works/workLabels.ts'

const ZONE = 'America/Argentina/Buenos_Aires'
const photo = (kind: 'before' | 'after' | 'other', id: string) => ({ id, kind, url: null })
const item = (professionalName: string, price?: number | null) => ({ id: 'x', serviceName: 'Corte', professionalName, price })

test('la tapa es el antes y el después, o la primera si falta alguna', () => {
  const ids = (...photos: ReturnType<typeof photo>[]) => coverPhotos(photos).map(({ id }) => id)
  assert.deepEqual(ids(photo('other', 'o'), photo('after', 'a'), photo('before', 'b')), ['b', 'a'])
  assert.deepEqual(ids(photo('after', 'a1'), photo('after', 'a2')), ['a1'])
  assert.deepEqual(ids(), [])
})

const charged = (items: ReturnType<typeof item>[], isPast = false) => chargedLabel({ items, isPast })

test('lo cobrado suma lo que tiene precio y aclara cuando es solo una parte', () => {
  assert.equal(charged([item('Ana', 45000), item('Ana', 15000)]), '$60.000')
  assert.equal(charged([item('Ana', 45000), item('Ana', null)]), '$45.000')
  assert.equal(charged([item('Ana', null)]), 'A definir')
  assert.equal(charged([item('Ana', 0)]), '$0')
  assert.equal(charged([item('Ana', null)], true), null)
  assert.equal(charged([item('Ana'), item('Bea', 15000)]), 'Lo tuyo: $15.000')
})

test('nombra a cada quien una sola vez', () => {
  assert.equal(teamLabel([item('Ana Ríos'), item('Beatriz Luna'), item('Ana Ríos')]), 'Ana y Beatriz')
})

test('agrupa por el mes del negocio, no el de UTC', () => {
  const work = (startAt: string) => ({ startAt }) as CompletedWork
  // El primero es 31 de diciembre a las 22 en Buenos Aires.
  const months = byMonth([work('2027-02-01T12:00:00Z'), work('2027-01-01T01:00:00Z'), work('2026-12-05T12:00:00Z')], ZONE)
  assert.deepEqual(months.map(({ month, works }) => [month, works.length]), [['febrero de 2027', 1], ['diciembre de 2026', 2]])
})

test('el nombre de la foto sirve en cualquier equipo', () => {
  assert.equal(photoFileName('Ñata Pérez / "Lola"', '2027-01-01T01:00:00Z', ZONE), 'nata-perez-lola-2026-12-31')
})

test('descargar la foto le pone nombre, tipo y número', () => {
  const url = 'https://storage/object/sign/trabajos/a/works/x.webp?token=t'
  const photos = [photo('before', 'a'), { id: 'b', kind: 'after' as const, url }]
  assert.equal(photoDownloadUrl(photos, photos[1], 'juli-2027-01-05'), `${url}&download=juli-2027-01-05-2-despues.webp`)
  assert.equal(photoDownloadUrl(photos, photos[0], 'juli'), undefined)
})

test('una foto suelta no lleva etiqueta', () => {
  assert.deepEqual((['other', 'before', 'after'] as const).map(photoTag), [null, 'Antes', 'Después'])
})
