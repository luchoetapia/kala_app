import { formatDate } from './format.ts'

// Las fechas van como 2027-01-05, sin zona horaria: son un día del calendario, no un instante.
const DAY_MS = 24 * 60 * 60 * 1000
const toIso = (at: number) => new Date(at).toISOString().slice(0, 10)

/** El día que marca el calendario del negocio en ese instante. */
export const dayOf = (at: Date, timeZone: string) => formatDate(at, timeZone).split('/').reverse().join('-')

export const addDays = (date: string, days: number) => toIso(Date.parse(date) + days * DAY_MS)

/** 1 es lunes y 7 es domingo. */
export const weekdayOf = (date: string) => new Date(date).getUTCDay() || 7

export const mondayOf = (date: string) => addDays(date, 1 - weekdayOf(date))

/** El mismo día de otro mes; si ese mes es más corto, el último. */
export function addMonths(date: string, months: number) {
  const [year, month, day] = date.split('-').map(Number)
  const lastDay = new Date(Date.UTC(year, month + months, 0)).getUTCDate()
  return toIso(Date.UTC(year, month - 1 + months, Math.min(day, lastDay)))
}

/** Las semanas enteras que muestra el almanaque de ese mes. */
export function monthWeeks(date: string): string[][] {
  const month = date.slice(0, 7)
  const weeks: string[][] = []
  for (let monday = mondayOf(`${month}-01`); monday.slice(0, 7) <= month; monday = addDays(monday, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(monday, i)))
  }
  return weeks
}

/** Una fecha escrita a mano: 5/1/2027, 5-1-27 o 5/1, que es la más cercana a hoy; con `isPast`, la última que pasó. null si no se entiende o no existe. */
export function parseDate(text: string, today: string, isPast = false): string | null {
  const match = /^(\d{1,2})[/.\- ](\d{1,2})(?:[/.\- ](\d{4}|\d{2}))?$/.exec(text.trim())
  if (!match) return null
  const [, day, month, year] = match
  const inYear = (y: number) => {
    const date = `${`${y}`.padStart(4, '0')}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
    const at = Date.parse(date)
    return !Number.isNaN(at) && toIso(at) === date ? date : null
  }
  if (year) return inYear(year.length === 2 ? 2000 + Number(year) : Number(year))
  const distance = (date: string) => Math.abs(Date.parse(date) - Date.parse(today))
  const thisYear = Number(today.slice(0, 4))
  return [thisYear - 1, thisYear, thisYear + 1]
    .flatMap((y) => inYear(y) ?? [])
    .filter((date) => !isPast || date <= today)
    .reduce<string | null>((best, date) => (best && distance(best) <= distance(date) ? best : date), null)
}

/** Una hora escrita a mano: 9, 930, 9:30 o 9.30. null si no se entiende. */
export function parseTime(text: string): string | null {
  const match = /^(\d{1,2})[:. ]?(\d{2})?$/.exec(text.trim())
  if (!match) return null
  const [, hours, minutes = '00'] = match
  return Number(hours) < 24 && Number(minutes) < 60 ? `${hours.padStart(2, '0')}:${minutes}` : null
}

/** Una fecha del calendario, escrita como `formatDate`. */
export const formatDay = (date: string, style?: Parameters<typeof formatDate>[2]) => formatDate(new Date(date), 'UTC', style)
