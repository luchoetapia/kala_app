import assert from 'node:assert/strict'
import { test } from 'node:test'

import { fitWithin } from '../src/common/helpers/resizeImage.ts'

test('achica hasta el máximo sin deformar', () => {
  assert.deepEqual(fitWithin(4000, 3000, 512), { width: 512, height: 384 })
  assert.deepEqual(fitWithin(3000, 4000, 512), { width: 384, height: 512 })
})

test('no agranda, y nunca queda sin alto ni ancho', () => {
  assert.deepEqual(fitWithin(300, 200, 512), { width: 300, height: 200 })
  assert.deepEqual(fitWithin(5000, 2, 512), { width: 512, height: 1 })
})
