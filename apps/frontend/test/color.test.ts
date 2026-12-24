import assert from 'node:assert/strict'
import { test } from 'node:test'

import { businessColors, hexToHsv, hsvToHex, parseHex, textOn } from '../src/common/helpers/color.ts'

test('un color no cambia al pasar por el selector', () => {
  for (const hex of ['#000000', '#FFFFFF', '#808080', '#FF0000', '#3B4BA3', '#DDE3F7', '#1E4D3B', '#FF00FE']) {
    assert.equal(hsvToHex(hexToHsv(hex)), hex)
  }
})

test('acepta el código como venga pegado y rechaza lo que no es un color', () => {
  assert.equal(parseHex(' 1e4d3b '), '#1E4D3B')
  assert.equal(parseHex('#abc'), '#AABBCC')
  for (const text of ['', '#12', 'azul', '#12345', '#GG0000', '##112233']) assert.equal(parseHex(text), null)
})

test('el texto y el borde se leen sobre colores claros y oscuros', () => {
  assert.equal(textOn('#3B4BA3'), '#FFFFFF')
  assert.equal(textOn('#F2C230'), '#111111')
  assert.deepEqual(businessColors('#F2C230'), {
    '--business': '#F2C230',
    '--on-business': '#111111',
    '--business-edge': '#111111',
    '--business-text': '#111111',
  })
  assert.deepEqual(businessColors('#3B4BA3', '#DDE3F7'), {
    '--business': '#3B4BA3',
    '--on-business': '#FFFFFF',
    '--business-edge': '#3B4BA3',
    '--business-text': '#3B4BA3',
    '--business-hover': '#DDE3F7',
    '--on-business-hover': '#111111',
  })
})
