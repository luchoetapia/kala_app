import { formatTime } from '../../common/helpers/format.ts'
import { usePanel } from '../usePanel.ts'
import { clientName, servicesLabel, STATUS_LOOKS, statusNote } from './appointmentLabels.ts'
import type { Appointment } from './useAppointments.ts'

/** Un turno en una lista. `compact` es para la columna de un día en la semana. */
export function AppointmentCard({ appointment, compact, onOpen }: { appointment: Appointment; compact?: boolean; onOpen: () => void }) {
  const { timezone, role } = usePanel().business
  const { startAt, endAt, status, items } = appointment
  const [start, end] = [startAt, endAt].map((at) => formatTime(new Date(at), timezone))
  const note = statusNote(status)
  const services =
    compact || role !== 'owner'
      ? servicesLabel(items.map((item) => item.serviceName))
      : items.map((item) => `${item.serviceName} con ${item.professionalName.split(' ')[0]}`).join(', ')

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`w-full cursor-pointer border text-left leading-snug wrap-break-word transition hover:ring-2 hover:ring-brand-edge motion-reduce:transition-none ${STATUS_LOOKS[status]} ${compact ? 'rounded-xl px-2.5 py-2 text-sm hyphens-auto' : 'flex gap-3.5 rounded-2xl px-4 py-3.5'}`}
    >
      {compact ? (
        <span className="block tabular-nums">
          {start} a {end}
        </span>
      ) : (
        <span className="w-12 flex-none text-[17px] font-semibold tabular-nums">
          {start}
          <span className="block text-[15px] font-normal">{end}</span>
        </span>
      )}
      <span className="block min-w-0 flex-1">
        <strong className={`block font-semibold ${compact ? 'text-[15px]' : 'text-[17px]'}`}>{clientName(appointment)}</strong>
        <span className="block">{services}</span>
        {note && <span className="block font-semibold">{note}</span>}
      </span>
    </button>
  )
}
