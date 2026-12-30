import type { ClientValues, CustomValue } from '@kala_app/shared'
import { formatDate, formatDecimal, formatList } from '../../common/helpers/format.ts'
import type { CustomField } from './useCustomFields.ts'

type Birthday = Pick<ClientValues, 'birthDay' | 'birthMonth'>

// 2024 es bisiesto: el 29 de febrero también es un cumpleaños.
const inLeapYear = (day: number, month: number) => new Date(Date.UTC(2024, month - 1, day))

export const MONTHS = Array.from({ length: 12 }, (_, i) => ({
  value: `${i + 1}`,
  label: formatDate(inLeapYear(1, i + 1), 'UTC', 'month'),
}))

/** 14 de marzo; null si no se sabe. */
export const birthdayLabel = ({ birthDay, birthMonth }: Birthday) =>
  birthDay && birthMonth ? formatDate(inLeapYear(birthDay, birthMonth), 'UTC', 'yearless') : null

/** Hoy, según la fecha del negocio. */
export const isBirthday = (client: Birthday, timeZone: string, now = new Date()) =>
  birthdayLabel(client) === formatDate(now, timeZone, 'yearless')

/** Cómo se lee en la ficha; null si está sin responder. */
export function customValueLabel({ type, options, unit }: CustomField, value: CustomValue | undefined): string | null {
  if (value === undefined) return null
  if (typeof value === 'boolean') return value ? 'Sí' : 'No'
  if (typeof value === 'number') return [formatDecimal(value), unit].filter(Boolean).join(' ')
  if (type === 'date') return formatDate(new Date(`${value}`), 'UTC')
  if (type === 'single_choice' || type === 'multiple_choice') {
    return formatList(options.filter(({ id }) => value === id || (Array.isArray(value) && value.includes(id))).map(({ label }) => label))
  }
  return `${value}`
}
