import { formatDate, formatTime } from '../../common/helpers/format.ts'
import type { TimeOff } from './useProfessionals.ts'

const SOON_MS = 7 * 24 * 60 * 60 * 1000

function read({ startAt, endAt }: TimeOff, timeZone: string) {
  const start = new Date(startAt)
  const end = new Date(endAt)
  const wholeDays = [start, end].every((date) => formatTime(date, timeZone) === '00:00')
  // El fin ya está libre: el último día ausente es el anterior.
  return { start, end, wholeDays, lastDay: new Date(end.getTime() - 1) }
}

/** del lunes 28 al miércoles 30 de diciembre, o el martes 5 de enero, de 14:00 a 17:00 */
export function timeOffDates(timeOff: TimeOff, timeZone: string): string {
  const { start, end, wholeDays, lastDay } = read(timeOff, timeZone)
  const date = (at: Date) => formatDate(at, timeZone, 'long')
  const from = date(start)
  if (wholeDays) {
    if (from === date(lastDay)) return `el ${from}`
    const sameMonth = formatDate(start, timeZone).slice(3) === formatDate(lastDay, timeZone).slice(3)
    return `del ${sameMonth ? formatDate(start, timeZone, 'day') : from} al ${date(lastDay)}`
  }
  if (from === date(lastDay)) return `el ${from}, de ${formatTime(start, timeZone)} a ${formatTime(end, timeZone)}`
  return `del ${from} a las ${formatTime(start, timeZone)} al ${date(end)} a las ${formatTime(end, timeZone)}`
}

/** El aviso de la ausencia actual o de los próximos 7 días; null si no hay que avisar. */
export function timeOffNotice(timeOff: TimeOff, timeZone: string, now = Date.now()): string | null {
  const { start, end, wholeDays, lastDay } = read(timeOff, timeZone)
  if (end.getTime() <= now || start.getTime() >= now + SOON_MS) return null
  const until = wholeDays
    ? `${formatDate(lastDay, timeZone, 'long')} inclusive`
    : `${formatDate(end, timeZone, 'long')} a las ${formatTime(end, timeZone)}`
  const text = start.getTime() <= now ? `Está ausente hasta el ${until}.` : `Va a estar ausente ${timeOffDates(timeOff, timeZone)}.`
  return timeOff.reason ? `${text} Motivo: ${timeOff.reason}.` : text
}
