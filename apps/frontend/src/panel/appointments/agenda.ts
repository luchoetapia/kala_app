import { addDays, dayOf, weekdayOf } from '../../common/helpers/calendar.ts'
import { formatTime } from '../../common/helpers/format.ts'
import type { Member } from './useAppointments.ts'

// Todo en minutos desde las 00:00 del día que se mira.
export type Span = { start: number; end: number }

export const DAY_MINUTES = 24 * 60
/** Sin horarios cargados ni turnos, se muestra este rango. */
const DEFAULT_HOURS = { start: 9 * 60, end: 19 * 60 }

export const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))
export const toTime = (minutes: number) => `${`${Math.floor(minutes / 60)}`.padStart(2, '0')}:${`${minutes % 60}`.padStart(2, '0')}`

function minuteOf(instant: string, day: string, timeZone: string) {
  const at = new Date(instant)
  const date = dayOf(at, timeZone)
  return date < day ? 0 : date > day ? DAY_MINUTES : toMinutes(formatTime(at, timeZone))
}

/** La parte de ese día; null si no lo toca. */
export function spanOn({ startAt, endAt }: { startAt: string; endAt: string }, day: string, timeZone: string): Span | null {
  const span = { start: minuteOf(startAt, day, timeZone), end: minuteOf(endAt, day, timeZone) }
  return span.end > span.start ? span : null
}

/** Reparte en carriles los que se pisan, para verlos uno al lado del otro. Van ordenados por inicio. */
export function withLanes<T extends Span>(spans: T[]): (T & { lane: number; lanes: number })[] {
  const result: (T & { lane: number; lanes: number })[] = []
  let group: typeof result = []
  let laneEnds: number[] = []
  const closeGroup = () => {
    for (const span of group) span.lanes = laneEnds.length
    group = []
    laneEnds = []
  }
  for (const span of spans) {
    if (laneEnds.every((end) => end <= span.start)) closeGroup()
    const free = laneEnds.findIndex((end) => end <= span.start)
    const lane = free < 0 ? laneEnds.length : free
    laneEnds[lane] = span.end
    const placed = { ...span, lane, lanes: 1 }
    group.push(placed)
    result.push(placed)
  }
  closeGroup()
  return result
}

const slotsOn = ({ schedule }: Pick<Member, 'schedule'>, day: string): Span[] =>
  schedule
    .filter(({ weekday }) => weekday === weekdayOf(day))
    .map(({ startTime, endTime }) => ({ start: toMinutes(startTime), end: toMinutes(endTime) }))
    .sort((a, b) => a.start - b.start)

/** Cuándo no atiende por su horario. Sin nada cargado en la semana no se sabe: ninguno. */
export function closedSpans(member: Pick<Member, 'schedule'>, day: string): Span[] {
  if (!member.schedule.length) return []
  const closed: Span[] = []
  let from = 0
  for (const { start, end } of slotsOn(member, day)) {
    if (start > from) closed.push({ start: from, end: start })
    from = Math.max(from, end)
  }
  return from < DAY_MINUTES ? [...closed, { start: from, end: DAY_MINUTES }] : closed
}

/** Las horas enteras que entran en pantalla: las de trabajo de ese día y las de sus turnos. */
export function visibleHours(team: Pick<Member, 'schedule'>[], day: string, busy: Span[]): Span {
  const spans = [...team.flatMap((member) => slotsOn(member, day)), ...busy]
  if (!spans.length) return DEFAULT_HOURS
  return {
    start: Math.floor(Math.min(...spans.map(({ start }) => start)) / 60) * 60,
    end: Math.ceil(Math.max(...spans.map(({ end }) => end)) / 60) * 60,
  }
}

/** De 09:00 a 13:00 y de 14:00 a 17:00. */
export function hoursLabel(member: Pick<Member, 'schedule'>, day: string) {
  if (!member.schedule.length) return 'Sin horarios cargados'
  const slots = slotsOn(member, day)
  if (!slots.length) return 'No atiende'
  const text = slots.map(({ start, end }) => `de ${toTime(start)} a ${toTime(end)}`).join(' y ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export const weekOf = (monday: string) => Array.from({ length: 7 }, (_, i) => addDays(monday, i))
