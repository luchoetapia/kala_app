import { Alert } from '../../common/components/Alert.tsx'
import { Avatar } from '../../common/components/Avatar.tsx'
import { Button } from '../../common/components/Button.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { Icon } from '../../common/components/Icon.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { formatDecimal, formatList } from '../../common/helpers/format.ts'
import { useSubmit } from '../../common/helpers/useSubmit.ts'
import { FactList } from '../components/FactList.tsx'
import { LoadState } from '../components/LoadState.tsx'
import { usePanel } from '../usePanel.ts'
import { timeOffDates, timeOffNotice } from './timeOffLabel.ts'
import {
  isLimitError,
  type ListedProfessional,
  type ProfessionalProfile,
  type TimeOff,
  useProfessional,
  useSaveProfessional,
} from './useProfessionals.ts'
import { userLabel } from './userLabel.ts'
import { WEEKDAYS } from './weekdays.ts'

type Props = {
  professional: ListedProfessional
  onClose: () => void
  onEdit: () => void
  onAddTimeOff: () => void
  /** Al activar sin lugar en el plan. */
  onLimit: (max: number) => void
}

export function ProfessionalDetail({ professional: listed, onClose, onEdit, onAddTimeOff, onLimit }: Props) {
  const { data: profile, isError, refetch } = useProfessional(listed.id)
  const { update } = useSaveProfessional()
  const { id, name, photoUrl, isActive, user } = profile ?? listed
  const keepsAccess = user?.status === 'active' && !user.isMe

  const { sending, onSubmit } = useSubmit(async () => {
    const deactivated = `${name} quedó inactivo.${keepsAccess ? ' Puede entrar a ver sus datos, pero no cargar nada.' : ''}`
    try {
      await update(id, { isActive: !isActive }, isActive ? deactivated : `${name} ya está activo.`)
    } catch (error) {
      if (isLimitError(error)) onLimit(error.details.max)
      throw error
    }
  })

  return (
    <Modal
      title={name}
      brand
      subtitle={isActive ? 'Activo' : 'Inactivo'}
      start={<Avatar name={name} variant="person" src={photoUrl} />}
      size="lg"
      onClose={onClose}
    >
      <ModalBody>
        {profile ? (
          <Profile profile={profile} onAddTimeOff={onAddTimeOff} />
        ) : (
          <LoadState failed={isError} message="No pudimos cargar la ficha." onRetry={refetch} />
        )}
      </ModalBody>
      <ModalFooter>
        <form onSubmit={onSubmit}>
          <Button type="submit" variant="subtle" disabled={sending || !profile}>
            {isActive ? 'Desactivar' : 'Activar'}
          </Button>
        </form>
        <Button onClick={onEdit}>Editar</Button>
      </ModalFooter>
    </Modal>
  )
}

function Profile({ profile, onAddTimeOff }: { profile: ProfessionalProfile; onAddTimeOff: () => void }) {
  const { active, business } = usePanel()
  const { id, phone, commissionPct, isActive, user, schedule, timeOff } = profile
  // Vienen en orden: solo la primera puede ser la próxima.
  const notice = isActive && timeOff[0] && timeOffNotice(timeOff[0], business.timezone)

  const facts = [
    ['Teléfono', phone ?? 'Sin cargar'],
    ...(active.access.features.includes('commissions')
      ? [['Comisión', commissionPct === null ? 'Sin comisión' : `${formatDecimal(commissionPct)} %`]]
      : []),
    ['Usuario', userLabel(user)],
  ]

  return (
    <>
      {notice && (
        <Alert level="warning" tinted>
          {notice}
        </Alert>
      )}
      <FactList facts={facts} />
      <section className="flex flex-col gap-2.5">
        <Heading as="h3" size="sm">
          Horarios
        </Heading>
        <dl className="flex flex-col gap-1.5">
          {WEEKDAYS.map(({ value, label }) => {
            const slots = schedule.filter(({ weekday }) => weekday === value)
            return (
              <div key={value} className={`flex justify-between gap-5 ${slots.length ? '' : 'text-gray'}`}>
                <dt>{label}</dt>
                <dd className="text-right tabular-nums">
                  {slots.length ? formatList(slots.map(({ startTime, endTime }) => `${startTime} a ${endTime}`)) : 'No atiende'}
                </dd>
              </div>
            )
          })}
        </dl>
      </section>
      <section className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <Heading as="h3" size="sm">
            Próximas ausencias
          </Heading>
          <Button variant="subtle" size="sm" onClick={onAddTimeOff}>
            Agregar ausencia
          </Button>
        </div>
        {timeOff.length ? (
          <ul className="flex flex-col gap-2">
            {timeOff.map((item) => (
              <TimeOffItem key={item.id} professionalId={id} timeOff={item} />
            ))}
          </ul>
        ) : (
          <p className="text-gray">No tiene ausencias cargadas.</p>
        )}
      </section>
    </>
  )
}

function TimeOffItem({ professionalId, timeOff }: { professionalId: string; timeOff: TimeOff }) {
  const { timezone } = usePanel().business
  const { removeTimeOff } = useSaveProfessional()
  const { sending, onSubmit } = useSubmit(() => removeTimeOff(professionalId, timeOff.id))
  const dates = timeOffDates(timeOff, timezone)

  return (
    <li className="flex items-center gap-3">
      <div className="min-w-0 flex-1 wrap-anywhere">
        <p className="font-semibold first-letter:uppercase">{dates}</p>
        <p className="text-gray">{timeOff.reason ?? 'Sin motivo cargado'}</p>
      </div>
      <form onSubmit={onSubmit}>
        <Button type="submit" variant="ghost" size="icon" aria-label={`Quitar la ausencia ${dates}`} disabled={sending}>
          <Icon name="trash" className="size-5.5" />
        </Button>
      </form>
    </li>
  )
}
