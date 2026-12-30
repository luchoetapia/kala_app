import { parseMoney } from '../../common/helpers/format.ts'
import type { CustomField } from './useCustomFields.ts'

/** Lo que se elige tocando: sí o no, y las listas. Lo demás se lee del formulario. */
export type Choice = boolean | string | string[] | null

export const isTyped = ({ type }: CustomField) => type === 'text' || type === 'number' || type === 'date' || type === 'time'

/** El valor a guardar; null si quedó sin responder. Un número mal escrito es NaN. */
export function readCustomValue(field: CustomField, choice: Choice | undefined, fields: Record<string, string>) {
  if (!isTyped(field)) return choice ?? null
  const text = fields[field.id].trim()
  return !text ? null : field.type === 'number' ? parseMoney(text) : text
}
