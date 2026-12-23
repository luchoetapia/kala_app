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
