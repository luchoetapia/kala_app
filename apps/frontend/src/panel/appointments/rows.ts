import { formatMoney, parseMoney } from '../../common/helpers/format.ts'
import type { AppointmentItem } from './useAppointments.ts'

/** Un servicio del turno mientras se carga. */
export type Row = {
  key: string
  /** Si ya estaba en el turno. */
  id?: string
  serviceId: string
  professionalId: string
  minutes: string
  price: string
}

export const newRow = (professionalId = ''): Row => ({ key: crypto.randomUUID(), serviceId: '', professionalId, minutes: '', price: '' })

/** Como se escribe en el campo, que ya tiene el $. */
export const priceText = (price: number | null) => (price === null ? '' : formatMoney(price).replace('$', ''))

export const toRow = ({ id, serviceId, professionalId, startAt, endAt, price = null }: AppointmentItem): Row => ({
  key: id,
  id,
  serviceId,
  professionalId,
  minutes: `${(Date.parse(endAt) - Date.parse(startAt)) / 60_000}`,
  price: priceText(price),
})

/** null es "a definir"; NaN si no se entiende. */
export const readPrice = (text: string) => (text.trim() ? parseMoney(text) : null)
export const isValidDuration = (minutes: string) => Number(minutes) >= 1 && Number(minutes) <= 1440
