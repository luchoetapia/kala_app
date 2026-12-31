import type { ExpenseView, PaymentMethod } from '@kala_app/shared'
import { formatDay } from '../../common/helpers/calendar.ts'

export const METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Efectivo',
  transfer: 'Transferencia',
  mercado_pago: 'Mercado Pago',
  debit: 'Débito',
  credit: 'Crédito',
  other: 'Otro',
}

/** Los errores de cada campo, para todos los formularios de gastos. */
export const EXPENSE_MESSAGES = {
  description: 'Escribí qué es, como alquiler o luz.',
  categoryId: 'Elegí una categoría.',
  amount: 'Poné un monto, como 45.000.',
  dueOn: 'Poné una fecha, como 10/1.',
  paidOn: 'Poné una fecha que no sea futura.',
  dayOfMonth: 'Poné un día, del 1 al 31.',
}

/** Lo que vence hoy todavía no está vencido. */
export const isOverdue = ({ status, dueOn }: ExpenseView, today: string) => status === 'pending' && dueOn! < today

/** Vence el 10 de enero */
export const dueLabel = (expense: ExpenseView, today: string) =>
  `${isOverdue(expense, today) ? 'Venció' : 'Vence'} el ${formatDay(expense.dueOn!, 'yearless')}`

/** Alquiler · 5 de enero, Transferencia */
export function expenseLine(expense: ExpenseView, today: string) {
  const { category, status, paidOn, method } = expense
  const detail = status === 'paid' ? `${formatDay(paidOn!, 'yearless')}, ${METHOD_LABELS[method!]}` : dueLabel(expense, today)
  return `${category.name} · ${detail}`
}

// En centavos: sumar decimales arrastra errores.
const sum = (expenses: ExpenseView[]) => expenses.reduce((cents, { amount }) => cents + Math.round(amount * 100), 0) / 100

/** Lo del mes, con las categorías que tienen gastos, de la que más suma a la que menos. */
export function summarize(expenses: ExpenseView[]) {
  const categories = new Map(expenses.map(({ category }) => [category.id, category]))
  return {
    paid: sum(expenses.filter(({ status }) => status === 'paid')),
    pending: sum(expenses.filter(({ status }) => status === 'pending')),
    byCategory: [...categories.values()]
      .map((category) => ({ ...category, total: sum(expenses.filter((expense) => expense.category.id === category.id)) }))
      .sort((a, b) => b.total - a.total),
  }
}
