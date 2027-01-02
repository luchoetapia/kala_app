import type { AppointmentStatus } from '@kala_app/shared'
import { formatPhone } from '@kala_app/shared'
import { type ReactNode, useState } from 'react'
import { Badge } from '../../common/components/Badge.tsx'
import { Button } from '../../common/components/Button.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { formatDuration, formatMoney, formatTime } from '../../common/helpers/format.ts'
import { useSubmit } from '../../common/helpers/useSubmit.ts'
import { ContactMenu } from '../clients/ContactMenu.tsx'
import { useNow } from '../useNow.ts'
import { usePanel } from '../usePanel.ts'
import { clientName, originLabel, photoDownloadUrl, photoFileName, servicesLabel, STATUS_LABELS, whenLabel } from './appointmentLabels.ts'
import { CompletionForm } from './CompletionForm.tsx'
import { ConflictsModal } from './ConflictsModal.tsx'
import { PhotoThumb } from './PhotoThumb.tsx'
import { PhotoViewer } from './PhotoViewer.tsx'
import { SupplyList } from './SupplyList.tsx'
import { type Appointment, type Conflict, conflictsOf, type Member, useAppointment, useSaveAppointment, type Work } from './useAppointments.ts'

type Props = {
  appointment: Appointment
  team: Member[]
  onClose: () => void
  /** Sin esto la ficha es solo para mirar. Con `recover`, para recuperarlo en otro horario. */
  onEdit?: (appointment: Appointment, recover?: boolean) => void
}

export function AppointmentDetail({ appointment: listed, team, onClose, onEdit }: Props) {
  const { timezone } = usePanel().business
  const now = useNow()
  const { data: appointment = listed } = useAppointment(listed.id, listed)
  const { changeStatus } = useSaveAppointment()
  const [cancelling, setCancelling] = useState(false)
  const [completing, setCompleting] = useState(false)
  const [conflicts, setConflicts] = useState<Conflict[] | null>(null)
  const { id, status, items, client, notes, works } = appointment
  const name = clientName(appointment)

  // Los precios ajenos no vienen.
  const isShared = items.some(({ price }) => price === undefined)
  const canEdit = onEdit && !isShared
  const isOpen = status === 'pending' || status === 'confirmed'
  const isDone = status === 'completed'
  const isRecoverable = status === 'cancelled' || status === 'absent'
  const hasStarted = Date.parse(appointment.startAt) <= now.getTime()
  const total = items.reduce((sum, { price }) => sum + (price ?? 0), 0)

  const workTitle = ({ itemIds }: Work) =>
    items.length > 1 && itemIds.length
      ? `Trabajo: ${servicesLabel(items.filter((item) => itemIds.includes(item.id)).map((item) => item.serviceName))}`
      : 'Trabajo'

  async function change(next: AppointmentStatus, message: string) {
    await changeStatus(id, next, message)
    onClose()
  }
  async function recover(confirm: boolean) {
    try {
      await changeStatus(id, 'confirmed', `Recuperaste el turno de ${name}.`, confirm)
    } catch (error) {
      const found = conflictsOf(error)
      if (!found) throw error
      return setConflicts(found)
    }
    onClose()
  }
  const absence = useSubmit(() => change('absent', `Marcaste que ${name} no vino.`))
  const confirmation = useSubmit(() => change('confirmed', `Confirmaste el turno de ${name}.`))
  const reopening = useSubmit(() => change('confirmed', `Reabriste el turno de ${name}.`))
  const recovery = useSubmit(() => recover(false))

  if (cancelling) {
    return (
      <CancelModal
        hasSupplies={!!works?.some(({ supplies }) => supplies.length)}
        title={`¿Cancelar el turno de ${name}?`}
        when={whenLabel(appointment, timezone)}
        onCancel={() => change('cancelled', `Cancelaste el turno de ${name}.`)}
        onBack={() => setCancelling(false)}
        onClose={onClose}
      />
    )
  }
  if (completing) return <CompletionForm appointment={appointment} onClose={onClose} onBack={() => setCompleting(false)} />
  if (conflicts) {
    return (
      <ConflictsModal
        conflicts={conflicts}
        subtitle={`${name}, ${whenLabel(appointment, timezone).toLowerCase()}`}
        team={team}
        items={items}
        text="Podés recuperarlo igual o cambiarle el horario."
        action="Recuperar igual"
        onConfirm={() => recover(true)}
        onChangeTime={() => onEdit!(appointment, true)}
        onClose={onClose}
      />
    )
  }

  return (
    <Modal title={name} brand subtitle={whenLabel(appointment, timezone)} size="lg" onClose={onClose}>
      <ModalBody>
        <div>
          <Badge>{STATUS_LABELS[status]}</Badge>
        </div>
        {isShared && (
          <p className="surface-mist rounded-[14px] px-4 py-3.5">
            Este turno es compartido. Si hay que cambiarlo, pedíselo a quien administra el negocio.
          </p>
        )}
        <ul className="border-b border-divider">
          {items.map((item) => (
            <li key={item.id} className="flex gap-3.5 border-t border-divider py-3.5">
              <span className="w-12.5 flex-none font-semibold tabular-nums">{formatTime(new Date(item.startAt), timezone)}</span>
              <div className="min-w-0 flex-1">
                <p className="text-[17px] font-semibold wrap-anywhere">{item.serviceName}</p>
                <p className="text-gray">
                  {item.professionalName}, {formatDuration((Date.parse(item.endAt) - Date.parse(item.startAt)) / 60_000)}
                </p>
              </div>
              {item.price !== undefined && (
                <span className="font-semibold tabular-nums">{item.price === null ? 'A definir' : formatMoney(item.price)}</span>
              )}
            </li>
          ))}
          {items.length > 1 && !isShared && (
            <li className="flex justify-between gap-3.5 border-t border-divider py-3.5 text-lg font-semibold">
              <span>Total</span>
              <span className="tabular-nums">{formatMoney(total)}</span>
            </li>
          )}
        </ul>
        {isDone && !works && <p className="text-muted">Cargando el trabajo…</p>}
        {isDone && works?.map((work) => <WorkSection key={work.id} work={work} title={workTitle(work)} fileName={photoFileName(name, appointment.startAt, timezone)} />)}
        {client?.phone && (
          <div className="-my-2 flex flex-wrap items-center justify-between gap-x-5">
            <span className="text-muted">Teléfono</span>
            <span className="font-semibold tabular-nums">
              <ContactMenu
                label="Teléfono"
                value={formatPhone(client.phone)}
                write={{ href: `https://wa.me/${client.phone.slice(1)}`, icon: 'chat', label: 'Escribir por WhatsApp' }}
                copyLabel="Copiar número"
              />
            </span>
          </div>
        )}
        {notes && (
          <section className="flex flex-col gap-1.5">
            <Heading as="h3" size="sm">
              {isDone ? 'Notas del turno' : 'Notas'}
            </Heading>
            <p className="whitespace-pre-line wrap-anywhere text-muted">{notes}</p>
          </section>
        )}
        <p className="text-[15px] text-gray">{originLabel(appointment, timezone)}</p>
        {canEdit && isOpen && (
          <div className="flex flex-wrap gap-x-7">
            {hasStarted && (
              <form onSubmit={absence.onSubmit}>
                <Button type="submit" variant="text" size="sm" disabled={absence.sending}>
                  No vino
                </Button>
              </form>
            )}
            <div className="text-danger">
              <Button variant="text" size="sm" onClick={() => setCancelling(true)}>
                Cancelar turno
              </Button>
            </div>
          </div>
        )}
      </ModalBody>
      {canEdit && (
        <ModalFooter>
          {isOpen && (
            <Button variant="subtle" onClick={() => onEdit(appointment)}>
              Editar
            </Button>
          )}
          {isDone && (
            <form onSubmit={reopening.onSubmit}>
              <Button type="submit" variant="subtle" disabled={reopening.sending}>
                Reabrir turno
              </Button>
            </form>
          )}
          {(isDone || status === 'confirmed' || (isOpen && hasStarted)) && (
            // Sin los trabajos guardados, completarlo los pisaría.
            <Button disabled={!works} onClick={() => setCompleting(true)}>
              {isDone ? 'Editar trabajo' : 'Completar'}
            </Button>
          )}
          {status === 'pending' && !hasStarted && (
            <form onSubmit={confirmation.onSubmit}>
              <Button type="submit" disabled={confirmation.sending}>
                Confirmar turno
              </Button>
            </form>
          )}
          {isRecoverable && (
            <form onSubmit={recovery.onSubmit}>
              <Button type="submit" disabled={recovery.sending}>
                Recuperar turno
              </Button>
            </form>
          )}
        </ModalFooter>
      )}
    </Modal>
  )
}

function WorkSection({ work: { notes, photos, supplies }, title, fileName }: { work: Work; title: string; fileName: string }) {
  const [enlarged, setEnlarged] = useState<string | null>(null)
  let content: ReactNode = <p className="text-gray">Sin notas ni fotos.</p>
  if (notes || photos.length || supplies.length) {
    content = (
      <>
        {notes && <p className="whitespace-pre-line wrap-anywhere text-muted">{notes}</p>}
        {photos.length > 0 && (
          <ul className="flex flex-wrap gap-2.5">
            {photos.map((photo) => (
              <li key={photo.id}>
                <PhotoThumb
                  kind={photo.kind}
                  url={photo.url}
                  onOpen={() => setEnlarged(photo.id)}
                  downloadUrl={photoDownloadUrl(photos, photo, fileName)}
                />
              </li>
            ))}
          </ul>
        )}
        {supplies.length > 0 && <SupplyList supplies={supplies} />}
      </>
    )
  }

  return (
    <section className="flex flex-col gap-2.5">
      <Heading as="h3" size="sm">
        {title}
      </Heading>
      {content}
      {enlarged && <PhotoViewer photos={photos} startId={enlarged} fileName={fileName} onClose={() => setEnlarged(null)} />}
    </section>
  )
}

type CancelProps = { /** Se completó y se reabrió. */ hasSupplies: boolean; title: string; when: string; onCancel: () => Promise<unknown>; onBack: () => void; onClose: () => void }

function CancelModal({ hasSupplies, title, when, onCancel, onBack, onClose }: CancelProps) {
  const { sending, onSubmit } = useSubmit(onCancel)
  return (
    <Modal title={title} subtitle={when} onClose={onClose}>
      <ModalBody>
        <p className="text-[17px] text-muted">
          El horario queda libre. Si cambia de idea, lo podés recuperar desde los cancelados de ese día.
        </p>
        {hasSupplies && <p className="text-[17px] text-muted">Los insumos anotados vuelven al stock.</p>}
      </ModalBody>
      <ModalFooter>
        <Button variant="subtle" onClick={onBack}>
          Volver al turno
        </Button>
        <form onSubmit={onSubmit}>
          <Button type="submit" variant="danger" disabled={sending}>
            {sending ? 'Cancelando…' : 'Cancelar turno'}
          </Button>
        </form>
      </ModalFooter>
    </Modal>
  )
}
