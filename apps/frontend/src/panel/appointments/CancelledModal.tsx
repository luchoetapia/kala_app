import { Modal, ModalBody } from '../../common/components/Modal.tsx'
import { formatDay } from '../../common/helpers/calendar.ts'
import { AppointmentCard } from './AppointmentCard.tsx'
import { capitalize } from './appointmentLabels.ts'
import type { Appointment } from './useAppointments.ts'

type Props = { day: string; appointments: Appointment[]; onOpen: (appointment: Appointment) => void; onClose: () => void }

export function CancelledModal({ day, appointments, onOpen, onClose }: Props) {
  return (
    <Modal title="Turnos cancelados" subtitle={capitalize(formatDay(day, 'long'))} onClose={onClose}>
      <ModalBody>
        <ul className="flex flex-col gap-2.5">
          {appointments.map((appointment) => (
            <li key={appointment.id}>
              <AppointmentCard appointment={appointment} onOpen={() => onOpen(appointment)} />
            </li>
          ))}
        </ul>
      </ModalBody>
    </Modal>
  )
}
