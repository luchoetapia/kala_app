import type { CSSProperties } from 'react'
import { Avatar } from '../../common/components/Avatar.tsx'
import { dayOf } from '../../common/helpers/calendar.ts'
import { formatTime } from '../../common/helpers/format.ts'
import { useNow } from '../useNow.ts'
import { usePanel } from '../usePanel.ts'
import { closedSpans, DAY_MINUTES, hoursLabel, type Span, spanOn, toMinutes, toTime, visibleHours, withLanes } from './agenda.ts'
import { clientName, STATUS_LABELS, STATUS_LOOKS, statusNote } from './appointmentLabels.ts'
import type { Appointment, AppointmentItem, Member } from './useAppointments.ts'

const PX_PER_MINUTE = 1.2
const SLOT = 30
const px = (minutes: number) => `${minutes * PX_PER_MINUTE}px`

/** Alguien del equipo, o quien ya no está activo pero tiene turnos ese día. */
export type Column = { id: string; name: string; member?: Member }

type Props = {
  day: string
  columns: Column[]
  /** Los de ese día, sin los cancelados. */
  appointments: Appointment[]
  onOpen: (appointment: Appointment) => void
  /** Sin esto la agenda es solo para mirar. */
  onCreate?: (time: string, professionalId: string) => void
}

type Block = Span & { appointment: Appointment; item: AppointmentItem }

/** El día, con una columna por profesional. */
export function DayGrid({ day, columns, appointments, onOpen, onCreate }: Props) {
  const { timezone } = usePanel().business
  const now = useNow()
  const nowTime = formatTime(now, timezone)

  const blocksOf = (professionalId: string): Block[] =>
    appointments
      .flatMap((appointment) =>
        appointment.items
          .filter((item) => item.professionalId === professionalId)
          .flatMap((item) => {
            const span = spanOn(item, day, timezone)
            return span ? { ...span, appointment, item } : []
          }),
      )
      .sort((a, b) => a.start - b.start)

  const blocks = new Map(columns.map(({ id }) => [id, blocksOf(id)]))
  const hours = visibleHours(columns.flatMap(({ member }) => member ?? []), day, [...blocks.values()].flat())
  const top = (minutes: number) => px(minutes - hours.start)
  const nowMinutes = toMinutes(nowTime)
  const showNow = dayOf(now, timezone) === day && nowMinutes >= hours.start && nowMinutes <= hours.end
  const hourLabels = Array.from({ length: (hours.end - hours.start) / 60 - 1 }, (_, i) => hours.start + (i + 1) * 60)
    // La hora actual taparía a la que tiene al lado.
    .filter((hour) => !showNow || Math.abs(hour - nowMinutes) > 15)
  const place = ({ start, end }: Span) => {
    const from = Math.max(start, hours.start)
    return { top: top(from), height: px(Math.min(end, hours.end) - from) }
  }

  return (
    <div className="overflow-x-auto rounded-[20px] border border-line [scrollbar-width:thin]">
      <div className="min-w-max">
        <div className="flex border-b border-line">
          <div className="sticky left-0 z-3 w-15.5 flex-none bg-white" />
          {columns.map(({ id, name, member }) => {
            const isAway = member?.timeOff.some((absence) => {
              const span = spanOn(absence, day, timezone)
              return span?.start === 0 && span.end === DAY_MINUTES
            })
            return (
              <div key={id} className="flex w-0 min-w-50 flex-1 items-center gap-2.5 border-l border-line px-3.5 py-3">
                <Avatar name={name} variant="person" size="sm" src={member?.photoUrl} />
                <div className="min-w-0 leading-snug">
                  <h3 className="truncate font-semibold">{name}</h3>
                  <p className="text-sm text-gray">{!member ? 'Inactivo' : isAway ? 'Ausente' : hoursLabel(member, day)}</p>
                </div>
              </div>
            )
          })}
        </div>
        <div className="relative flex" style={{ height: px(hours.end - hours.start) }}>
          <div className="sticky left-0 z-3 w-15.5 flex-none bg-white">
            {hourLabels.map((hour) => (
              <span
                key={hour}
                style={{ top: top(hour) }}
                className="absolute right-2.5 -translate-y-1/2 text-sm text-gray tabular-nums"
              >
                {toTime(hour)}
              </span>
            ))}
            {showNow && (
              <span
                style={{ top: top(nowMinutes) }}
                className="absolute left-1 z-1 -translate-y-1/2 rounded-md bg-ink px-1.25 text-sm font-semibold text-white tabular-nums"
              >
                {nowTime}
              </span>
            )}
          </div>
          {columns.map(({ id, name, member }) => (
            <section
              key={id}
              aria-label={`Turnos de ${name}`}
              className="relative w-0 min-w-50 flex-1 border-l border-line"
              style={{
                backgroundImage: 'linear-gradient(to top, var(--color-line) 1px, transparent 1px)',
                backgroundSize: `100% ${px(60)}`,
              }}
            >
              {member &&
                closedSpans(member, day)
                  .filter(({ start, end }) => end > hours.start && start < hours.end)
                  .map((span) => <div key={span.start} aria-hidden="true" style={place(span)} className="absolute inset-x-0 bg-mist" />)}
              {onCreate &&
                member &&
                Array.from({ length: (hours.end - hours.start) / SLOT }, (_, i) => toTime(hours.start + i * SLOT)).map((time) => (
                  <button
                    key={time}
                    type="button"
                    // Con el teclado se usa "Nuevo turno": serían demasiadas paradas.
                    tabIndex={-1}
                    aria-label={`Nuevo turno a las ${time} con ${name}`}
                    onClick={() => onCreate(time, id)}
                    style={{ top: top(toMinutes(time)), height: px(SLOT) }}
                    className="absolute inset-x-0 cursor-pointer pl-2.5 text-left text-sm font-semibold text-transparent hover:bg-line/60 hover:text-ink"
                  >
                    + {time}
                  </button>
                ))}
              {member?.timeOff.map((absence) => {
                const span = spanOn(absence, day, timezone)
                if (!span || span.end <= hours.start || span.start >= hours.end) return null
                return (
                  <div key={absence.startAt} style={place(span)} className="pointer-events-none absolute inset-x-0 overflow-hidden p-1.25">
                    <div className="h-full overflow-hidden rounded-[10px] bg-line/60 px-3 py-1.5 text-[15px] leading-snug">
                      <strong className="font-semibold">Ausente</strong>
                      {absence.reason && <span className="block">{absence.reason}</span>}
                    </div>
                  </div>
                )
              })}
              {withLanes(blocks.get(id)!).map(({ appointment, item, start, end, lane, lanes }) => (
                <AgendaBlock
                  key={item.id}
                  {...{ appointment, item, start, end }}
                  onOpen={() => onOpen(appointment)}
                  style={{
                    top: `calc(${top(start)} + 1px)`,
                    height: `calc(${px(end - start)} - 2px)`,
                    left: `calc(${(100 * lane) / lanes}% + 5px)`,
                    width: `calc(${100 / lanes}% - 10px)`,
                  }}
                />
              ))}
            </section>
          ))}
          {showNow && (
            <div aria-hidden="true" style={{ top: top(nowMinutes) }} className="pointer-events-none absolute right-0 left-15.5 z-2 h-0.5 -translate-y-1/2 bg-ink" />
          )}
        </div>
      </div>
    </div>
  )
}

function AgendaBlock({ appointment, item, start, end, onOpen, style }: Block & { onOpen: () => void; style: CSSProperties }) {
  const { status } = appointment
  const minutes = end - start
  const note = statusNote(status)
  const name = clientName(appointment)

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${name}, ${item.serviceName}, de ${toTime(start)} a ${toTime(end)}, ${STATUS_LABELS[status]}`}
      style={style}
      className={`absolute z-1 flex cursor-pointer flex-col overflow-hidden rounded-[10px] border px-2 text-left text-sm transition hover:ring-2 hover:ring-brand-edge motion-reduce:transition-none ${STATUS_LOOKS[status]} ${minutes < 25 ? 'justify-center leading-none' : 'py-1 leading-snug'}`}
    >
      <strong className={`block w-full truncate font-semibold ${minutes < 25 ? '' : 'text-[15px]'}`}>
        <span className="tabular-nums">{toTime(start)}</span> {name}
        {minutes < 40 && note && ` · ${note}`}
      </strong>
      {minutes >= 40 && (
        <span className="block w-full truncate">
          {item.serviceName}
          {minutes < 60 && note && ` · ${note}`}
        </span>
      )}
      {minutes >= 60 && note && <span className="block w-full truncate font-semibold">{note}</span>}
    </button>
  )
}
