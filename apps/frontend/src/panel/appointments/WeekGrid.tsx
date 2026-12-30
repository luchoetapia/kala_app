import { formatDay, weekdayOf } from '../../common/helpers/calendar.ts'
import { AppointmentCard } from './AppointmentCard.tsx'
import type { Appointment, Member } from './useAppointments.ts'

type Props = {
  days: string[]
  today: string
  team: Member[]
  /** Los de un día, sin los cancelados. */
  appointmentsOf: (day: string) => Appointment[]
  onOpen: (appointment: Appointment) => void
  onOpenDay: (day: string) => void
}

/** La semana: una lista por día. */
export function WeekGrid({ days, today, team, appointmentsOf, onOpen, onOpenDay }: Props) {
  // Quien no cargó horarios puede atender cualquier día.
  const isClosed = (day: string) =>
    team.length > 0 && team.every(({ schedule }) => schedule.length > 0 && !schedule.some(({ weekday }) => weekday === weekdayOf(day)))

  return (
    <div className="grid min-h-160 grid-cols-7 overflow-hidden rounded-[20px] border border-line">
      {days.map((day) => {
        const appointments = appointmentsOf(day)
        const label = formatDay(day, 'long')
        return (
          <section key={day} aria-label={label} className="flex min-w-0 flex-col not-first:border-l not-first:border-line">
            <button
              type="button"
              aria-label={`Ver el ${label}`}
              aria-current={day === today ? 'date' : undefined}
              onClick={() => onOpenDay(day)}
              className="flex min-h-16 cursor-pointer items-center gap-2 border-b border-line px-2.5 text-[15px] font-medium transition-colors hover:bg-hover hover:text-on-hover"
            >
              {formatDay(day, 'short').split(' ')[0]}
              <span className={`grid size-8.5 place-items-center rounded-full text-lg font-semibold ${day === today ? 'bg-brand text-on-brand' : ''}`}>
                {Number(day.slice(8))}
              </span>
            </button>
            <div className="flex flex-1 flex-col gap-1.5 px-1.5 pt-2 pb-3">
              {appointments.map((appointment) => (
                <AppointmentCard key={appointment.id} compact appointment={appointment} onOpen={() => onOpen(appointment)} />
              ))}
              {!appointments.length && (
                <p className="px-1 py-1.5 text-[15px] text-gray">{isClosed(day) ? 'Nadie atiende' : 'Sin turnos'}</p>
              )}
            </div>
          </section>
        )
      })}
    </div>
  )
}
