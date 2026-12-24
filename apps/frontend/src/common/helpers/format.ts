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

/** 45 min, 2 h o 1 h 30 min. */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return [hours && `${hours} h`, rest && `${rest} min`].filter(Boolean).join(' ')
}

const DATE_STYLES = {
  /** mar 5 */
  short: { weekday: 'short', day: 'numeric' },
  /** martes 5 de enero */
  long: { weekday: 'long', day: 'numeric', month: 'long' },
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
