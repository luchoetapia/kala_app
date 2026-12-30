import { Button } from '../../common/components/Button.tsx'
import { Icon } from '../../common/components/Icon.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { dayOf } from '../../common/helpers/calendar.ts'
import { useSubmit } from '../../common/helpers/useSubmit.ts'
import { usePanel } from '../usePanel.ts'
import { conflictLabel } from './appointmentLabels.ts'
import type { AppointmentItem, Conflict, Member } from './useAppointments.ts'

type Props = {
  conflicts: Conflict[]
  subtitle: string
  team: Member[]
  /** Los que ya estaban en el turno: alguno puede no estar más en el equipo. */
  items?: AppointmentItem[]
  text: string
  /** Seguir a pesar de los choques. */
  action: string
  onConfirm: () => Promise<unknown>
  onChangeTime: () => void
  /** Atender ahora no tiene otro horario: solo se puede volver. */
  backLabel?: string
  onClose: () => void
}

export function ConflictsModal({ conflicts, subtitle, team, items = [], text, action, onConfirm, onChangeTime, backLabel = 'Cambiar el horario', onClose }: Props) {
  const { timezone } = usePanel().business
  const { sending, onSubmit } = useSubmit(onConfirm)

  return (
    <Modal title={conflicts.length > 1 ? 'Revisá estos horarios' : 'Ese horario no está libre'} subtitle={subtitle} size="lg" onClose={onClose}>
      <ModalBody>
        <ul className="flex flex-col gap-2.5">
          {conflicts.map((conflict, i) => {
            const member = team.find(({ id }) => id === conflict.professionalId)
            const name =
              member?.name ?? items.find(({ professionalId }) => professionalId === conflict.professionalId)?.professionalName ?? 'Profesional'
            const { title, detail } = conflictLabel(conflict, name, member, dayOf(new Date(conflict.startAt), timezone), timezone)
            return (
              <li key={i} className="flex items-start gap-3 rounded-[14px] bg-notice-soft px-4 py-3.5">
                <span className="mt-0.5 grid size-5.5 flex-none place-items-center rounded-full bg-notice">
                  <Icon name="exclamation" className="size-4" />
                </span>
                <div>
                  <p className="text-[17px] font-semibold">{title}</p>
                  <p>{detail}</p>
                </div>
              </li>
            )
          })}
        </ul>
        <p className="text-[17px] text-muted">{text}</p>
      </ModalBody>
      <ModalFooter>
        <form onSubmit={onSubmit}>
          <Button type="submit" variant="subtle" disabled={sending}>
            {sending ? 'Guardando…' : action}
          </Button>
        </form>
        <Button onClick={onChangeTime}>{backLabel}</Button>
      </ModalFooter>
    </Modal>
  )
}
