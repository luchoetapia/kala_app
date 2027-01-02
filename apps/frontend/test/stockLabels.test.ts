import type { MovementView } from '@kala_app/shared'
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { boughtLabel, costLabel, minLabel, movementLine, stockLabel, supplyLabel, trackingLabel } from '../src/panel/stock/stockLabels.ts'

const container = (stock: number, openCount = 0) => ({ tracking: 'container', unit: null, stock, openCount }) as const
const amount = (stock: number, unit = 'ml') => ({ tracking: 'amount', unit, stock, openCount: 0 }) as const
const movement = (change: Partial<MovementView>): MovementView => ({
  id: 'x',
  kind: 'purchase',
  quantity: 0,
  openQuantity: 0,
  reason: null,
  note: null,
  supplier: null,
  client: null,
  occurredOn: '2027-01-05',
  isReversal: false,
  canVoid: false,
  ...change,
})

test('dice cuánto queda según cómo se cuenta', () => {
  assert.equal(stockLabel(container(3, 2)), '3 nuevos y 2 empezados')
  assert.equal(stockLabel(container(1, 1)), '1 nuevo y 1 empezado')
  assert.equal(stockLabel(container(1)), '1 nuevo')
  assert.equal(stockLabel(container(-2)), '−2 nuevos')
  assert.equal(stockLabel(amount(1450)), '1.450 ml')
  assert.equal(stockLabel(amount(0.5, 'kg')), '0,5 kg')
})

test('cada movimiento dice qué pasó y cuánto cambió', () => {
  const line = (change: Partial<MovementView>, product: Parameters<typeof stockLabel>[0] = container(0)) =>
    Object.values(movementLine(movement(change), product))
  assert.deepEqual(line({ quantity: 2 }), ['Compra', '+2 nuevos'])
  assert.deepEqual(line({ quantity: -2, isReversal: true }), ['Compra anulada', '−2 nuevos'])
  assert.deepEqual(line({ kind: 'loss', reason: 'expired', openQuantity: -1 }), ['Pérdida: se venció', '−1 empezado'])
  assert.deepEqual(line({ kind: 'loss', reason: 'other', quantity: -1 }), ['Pérdida', '−1 nuevo'])
  assert.deepEqual(line({ kind: 'loss', reason: 'lost', quantity: 1, isReversal: true }), ['Pérdida anulada', '+1 nuevo'])
  assert.deepEqual(line({ kind: 'adjustment', quantity: 1, openQuantity: -2 }), ['Corrección', '+1 nuevo y −2 empezados'])
  assert.deepEqual(line({ kind: 'initial', quantity: 1, openQuantity: 3 }), ['Carga inicial', '1 nuevo y 3 empezados'])
  assert.deepEqual(line({ kind: 'initial' }), ['Carga inicial', '0 nuevos'])
  assert.deepEqual(line({ kind: 'loss', reason: 'broken', quantity: -60.5 }, amount(0)), ['Pérdida: se rompió', '−60,5 ml'])
})

test('nombra la forma de contar, el mínimo y el costo', () => {
  assert.equal(trackingLabel(container(0)), 'Por envase')
  assert.equal(trackingLabel(amount(0, 'g')), 'Por cantidad, en gramos')
  assert.equal(trackingLabel(amount(0, 'pares')), 'Por cantidad, en pares')
  assert.equal(minLabel(container(0), 2), '2 nuevos')
  assert.equal(minLabel(amount(0), 500), '500 ml')
  assert.equal(boughtLabel(null, 1), '1 envase')
  assert.equal(boughtLabel(null, 4), '4 envases')
  assert.equal(boughtLabel('ml', 2000), '2.000 ml')
  assert.equal(costLabel(container(0), 8500), '$8.500')
  assert.equal(costLabel(amount(0), 9.5), '$9,50 por ml')
  assert.equal(costLabel(amount(0, 'unidades'), 120), '$120 por unidad')
})

test('dice cómo se usó cada insumo, igual en el trabajo y en los movimientos', () => {
  const cases = [
    [{ used: 'new', isFinished: false }, { quantity: -1, openQuantity: 1 }, 'Uno nuevo, quedó empezado'],
    [{ used: 'new', isFinished: true }, { quantity: -1, openQuantity: 0 }, 'Uno nuevo, se terminó'],
    [{ used: 'open', isFinished: false }, { quantity: 0, openQuantity: 0 }, 'Uno empezado'],
    [{ used: 'open', isFinished: true }, { quantity: 0, openQuantity: -1 }, 'Uno empezado, se terminó'],
  ] as const
  for (const [supply, change, label] of cases) {
    assert.equal(supplyLabel({ ...supply, quantity: null, product: container(0) }), label)
    assert.deepEqual(movementLine(movement({ kind: 'use', ...change }), container(0)), { title: 'Usado en un trabajo', change: label })
  }
  assert.equal(supplyLabel({ used: null, isFinished: false, quantity: 60, product: amount(0) }), '60 ml')
  assert.deepEqual(Object.values(movementLine(movement({ kind: 'use', quantity: -60 }), amount(0))), ['Usado en un trabajo', '−60 ml'])
})

test('un uso corregido dice qué volvió', () => {
  const corrected = (change: Partial<MovementView>, product: Parameters<typeof stockLabel>[0]) =>
    Object.values(movementLine(movement({ kind: 'use', isReversal: true, ...change }), product))
  assert.deepEqual(corrected({ quantity: 60 }, amount(0)), ['Uso corregido', '+60 ml'])
  assert.deepEqual(corrected({ quantity: 1, openQuantity: -1 }, container(0)), ['Uso corregido', '+1 nuevo y −1 empezado'])
  assert.deepEqual(corrected({}, container(0)), ['Uso corregido', 'Sin cambios'])
})
