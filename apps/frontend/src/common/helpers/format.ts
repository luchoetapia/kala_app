const LOCALE = 'es-AR'

/** $45.000, o $1.234,50 si tiene centavos. */
export function formatMoney(amount: number): string {
  const decimals = Number.isInteger(amount) ? 0 : 2
  return new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
    .format(amount)
    .replace(/\s/g, '')
}

/** Lo que alguien escribe como precio: 45000, 45.000, 1.234,50 o 1234.50; NaN si no se entiende. */
export function parseMoney(text: string): number {
  const amount = text.replace(/[$\s]/g, '')
  if (/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(amount)) return Number(amount.replaceAll('.', '').replace(',', '.'))
  return /^\d+\.\d{1,2}$/.test(amount) ? Number(amount) : NaN
}

/** 12,5: como se escribe un número con decimales. */
export const formatDecimal = (value: number) => `${value}`.replace('.', ',')

/** 45 min, 2 h o 1 h 30 min. */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return [hours && `${hours} h`, rest && `${rest} min`].filter(Boolean).join(' ')
}

const DATE_STYLES = {
  /** mar 5 */
  short: { weekday: 'short', day: 'numeric' },
  /** martes 5 */
  day: { weekday: 'long', day: 'numeric' },
  /** martes 5 de enero */
  long: { weekday: 'long', day: 'numeric', month: 'long' },
  /** 5 de enero */
  yearless: { day: 'numeric', month: 'long' },
  /** enero */
  month: { month: 'long' },
  /** enero de 2027 */
  monthYear: { month: 'long', year: 'numeric' },
  /** 05/01/2027 */
  numeric: { day: '2-digit', month: '2-digit', year: 'numeric' },
} satisfies Record<string, Intl.DateTimeFormatOptions>

export type DateStyle = keyof typeof DATE_STYLES

// La zona horaria es obligatoria: es la del negocio, no la del navegador ni la del servidor.
export function formatDate(date: Date, timeZone: string, style: DateStyle = 'numeric'): string {
  return new Intl.DateTimeFormat(LOCALE, { timeZone, ...DATE_STYLES[style] }).format(date).replace(',', '')
}

/** 09:30, en formato de 24 horas. */
export function formatTime(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date)
}

/** El instante de una fecha (2027-01-05) y hora (09:30) del negocio. Sin fecha u hora válidas, una fecha inválida. */
export function toInstant(date: string, time: string, timeZone: string): Date {
  const wanted = Date.parse(`${date}T${time}Z`)
  if (Number.isNaN(wanted)) return new Date(NaN)
  const localClock = (at: Date) => {
    const [day, month, year] = formatDate(at, timeZone).split('/')
    return Date.parse(`${year}-${month}-${day}T${formatTime(at, timeZone)}Z`)
  }
  let instant = wanted
  // La segunda vuelta corrige si en el medio cambia la hora de verano.
  for (let i = 0; i < 2; i++) instant += wanted - localClock(new Date(instant))
  return new Date(instant)
}

/** lunes, martes y sábado */
export const formatList = (items: string[]) => new Intl.ListFormat('es', { type: 'conjunction' }).format(items)

/** 1.450, 0,5 o −2. */
export const formatNumber = (value: number) =>
  new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 2 }).format(value).replace('-', '−')
