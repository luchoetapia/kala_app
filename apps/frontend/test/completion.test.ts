import type { SupplyView } from '@kala_app/shared'
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { type Grouping, groupsFor, regroup, startGrouping, toWorks } from '../src/panel/appointments/completion.ts'

const ITEMS = ['color', 'corte', 'brushing']
const photo = (id: string) => ({ id, kind: 'before' as const, url: null })
const saved = (id: string, itemIds: string[], notes: string | null, photos: string[] = [], supplies: SupplyView[] = []) => ({
  id,
  itemIds,
  notes,
  photos: photos.map(photo),
  supplies,
})
const photoIds = (grouping: Grouping) => toWorks(grouping, ITEMS).flatMap((work) => work.photoIds).sort()

test('sin nada guardado arranca todo junto', () => {
  const start = startGrouping(ITEMS, [])
  assert.equal(start.mode, 'together')
  assert.deepEqual(toWorks(start, ITEMS), [{ id: undefined, itemIds: ITEMS, notes: null, photoIds: [], supplies: [] }])
})

test('vuelve a mostrar lo guardado como estaba', () => {
  const start = startGrouping(ITEMS, [saved('w1', ['color', 'corte'], 'Color 7.1', ['a']), saved('w2', ['brushing'], null, ['b'])])
  assert.equal(start.mode, 'combined')
  assert.deepEqual(toWorks(start, ITEMS), [
    { id: 'w1', itemIds: ['color', 'corte'], notes: 'Color 7.1', photoIds: ['a'], supplies: [] },
    { id: 'w2', itemIds: ['brushing'], notes: null, photoIds: ['b'], supplies: [] },
  ])
})

test('lo de un servicio que se quitó pasa al primer trabajo, sin su id', () => {
  const start = startGrouping(['color'], [saved('w1', ['color'], 'Uno', ['a']), saved('w2', [], 'Dos', ['b'])])
  assert.deepEqual(toWorks(start, ['color']), [{ id: 'w1', itemIds: ['color'], notes: 'Uno\nDos', photoIds: ['a', 'b'], supplies: [] }])
  // Aunque no haya quedado ninguno con servicios.
  assert.equal(toWorks(startGrouping(['color'], [saved('w2', [], 'Dos')]), ['color'])[0].notes, 'Dos')
})

test('juntar suma notas y fotos; separar las deja en el del primer servicio', () => {
  const start = startGrouping(ITEMS, [saved('w1', ['color'], 'Uno', ['a']), saved('w2', ['corte'], 'Dos', ['b']), saved('w3', ['brushing'], null, ['c'])])
  assert.equal(start.mode, 'separate')
  const joined = regroup(start, groupsFor('together', 3), 'together')
  assert.deepEqual(toWorks(joined, ITEMS), [{ id: 'w1', itemIds: ITEMS, notes: 'Uno\nDos', photoIds: ['a', 'b', 'c'], supplies: [] }])
  const split = regroup(joined, groupsFor('separate', 3), 'separate')
  assert.deepEqual(toWorks(split, ITEMS).map(({ id, notes, photoIds }) => [id, notes, photoIds.length]), [
    ['w1', 'Uno\nDos', 3],
    [undefined, null, 0],
    [undefined, null, 0],
  ])
})

test('ningún reparto pierde fotos ni repite un trabajo', () => {
  let grouping = startGrouping(ITEMS, [saved('w1', ['color', 'corte'], 'Uno', ['a', 'b']), saved('w2', ['brushing'], 'Dos', ['c'])])
  for (const groups of [[1, 0, 1], [2, 2, 0], [0, 1, 2], [1, 1, 1], [0, 2, 0], groupsFor('combined', 3)]) {
    grouping = regroup(grouping, groups, 'combined')
    assert.deepEqual(photoIds(grouping), ['a', 'b', 'c'])
    const ids = toWorks(grouping, ITEMS).flatMap(({ id }) => id ?? [])
    assert.equal(new Set(ids).size, ids.length)
    assert.deepEqual(toWorks(grouping, ITEMS).flatMap(({ itemIds }) => itemIds).sort(), [...ITEMS].sort())
  }
})

const supply = (id: string): SupplyView => ({
  id,
  product: { id: `de ${id}`, name: id, tracking: 'container', unit: null, stock: 1, openCount: 1 },
  used: 'open',
  isFinished: true,
  quantity: null,
})

test('al juntar se suman los insumos, y al separar quedan en el del primer servicio', () => {
  const ids = (grouping: Grouping) => toWorks(grouping, ITEMS).map(({ supplies }) => supplies.map(({ id }) => id))
  const start = startGrouping(ITEMS, [saved('w1', ['color'], null, [], [supply('s1')]), saved('w2', ['corte', 'brushing'], null, [], [supply('s2')])])
  assert.deepEqual(toWorks(start, ITEMS)[0].supplies, [{ id: 's1', productId: 'de s1', used: 'open', isFinished: true }])
  const joined = regroup(start, groupsFor('together', 3), 'together')
  assert.deepEqual(ids(joined), [['s1', 's2']])
  assert.deepEqual(ids(regroup(joined, groupsFor('separate', 3), 'separate')), [['s1', 's2'], [], []])
})
