import type { ProductView } from '@kala_app/shared'
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { canAddNew, isMissingQuantity, startSupply, toSupply } from '../src/panel/appointments/supplies.ts'

const product = (change: Partial<ProductView> = {}) =>
  ({ id: 'esmalte', name: 'Esmalte', tracking: 'container', unit: null, stock: 3, openCount: 2, ...change }) as ProductView
const water = product({ id: 'agua', tracking: 'amount', unit: 'ml', stock: 100, openCount: 0 })

test('arranca por el empezado si hay alguno; si no, por uno nuevo', () => {
  assert.equal(startSupply(product()).used, 'open')
  assert.equal(startSupply(product({ openCount: 0 })).used, 'new')
  assert.deepEqual([startSupply(water).used, startSupply(water).quantity], [null, ''])
})

test('los manda como los espera la API', () => {
  assert.deepEqual(toSupply(startSupply(product())), { id: undefined, productId: 'esmalte', used: 'open', isFinished: false })
  assert.deepEqual(toSupply({ ...startSupply(water), id: 's1', quantity: '1.500,5' }), { id: 's1', productId: 'agua', quantity: 1500.5 })
})

test('ofrece agregar uno nuevo solo cuando se terminó y todavía no hay otro nuevo', () => {
  const finished = { ...startSupply(product()), isFinished: true }
  assert.equal(canAddNew(finished, [finished]), true)
  assert.equal(canAddNew({ ...finished, isFinished: false }, [finished]), false)
  const other = { ...startSupply(product({ openCount: 0 })) }
  assert.equal(canAddNew(finished, [finished, other]), false)
  assert.equal(canAddNew(finished, [finished, { ...other, product: product({ id: 'otro' }) }]), true)
})

test('por cantidad hay que poner cuánto', () => {
  assert.equal(isMissingQuantity(startSupply(product())), false)
  assert.equal(isMissingQuantity(startSupply(water)), true)
  assert.equal(isMissingQuantity({ ...startSupply(water), quantity: '0' }), true)
  assert.equal(isMissingQuantity({ ...startSupply(water), quantity: '0,5' }), false)
})
