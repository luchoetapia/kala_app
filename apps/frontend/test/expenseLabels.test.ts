import type { ExpenseView } from '@kala_app/shared'
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { expenseLine, isOverdue, summarize } from '../src/panel/expenses/expenseLabels.ts'

const TODAY = '2027-01-05'
const expense = (change: Partial<ExpenseView>): ExpenseView => ({
  id: 'x',
  category: { id: 'servicios', name: 'Servicios' },
  description: 'Luz',
  amount: 100,
  status: 'pending',
  dueOn: '2027-01-10',
  paidOn: null,
  method: null,
  isEstimated: false,
  purchase: null,
  ...change,
})

test('dice cuándo vence, cuándo venció o cómo se pagó', () => {
  assert.equal(expenseLine(expense({}), TODAY), 'Servicios · Vence el 10 de enero')
  assert.equal(expenseLine(expense({ dueOn: '2027-01-03' }), TODAY), 'Servicios · Venció el 3 de enero')
  const paid = expense({ status: 'paid', paidOn: '2027-01-05', method: 'transfer' })
  assert.equal(expenseLine(paid, TODAY), 'Servicios · 5 de enero, Transferencia')
})

test('lo que vence hoy todavía no está vencido, y lo pagado nunca', () => {
  assert.equal(isOverdue(expense({ dueOn: TODAY }), TODAY), false)
  assert.equal(isOverdue(expense({ dueOn: '2027-01-04' }), TODAY), true)
  assert.equal(isOverdue(expense({ dueOn: '2027-01-04', status: 'paid', paidOn: TODAY, method: 'cash' }), TODAY), false)
})

test('suma sin perder centavos y ordena las categorías por lo que se gastó', () => {
  const rent = { id: 'alquiler', name: 'Alquiler' }
  const paid = { status: 'paid', paidOn: TODAY, method: 'cash' } as const
  assert.deepEqual(summarize([expense({ amount: 0.1 }), expense({ amount: 0.2 }), expense({ amount: 5, category: rent, ...paid })]), {
    paid: 5,
    pending: 0.3,
    byCategory: [
      { ...rent, total: 5 },
      { id: 'servicios', name: 'Servicios', total: 0.3 },
    ],
  })
  assert.deepEqual(summarize([]), { paid: 0, pending: 0, byCategory: [] })
})
