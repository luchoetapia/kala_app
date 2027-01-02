import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '../../common/components/Button.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { dayOf } from '../../common/helpers/calendar.ts'
import { formatDate, formatMoney } from '../../common/helpers/format.ts'
import { useSubmit } from '../../common/helpers/useSubmit.ts'
import { capitalize, clientName, photoDownloadUrl, photoFileName, whenLabel } from '../appointments/appointmentLabels.ts'
import type { AppointmentLink } from '../appointments/AppointmentsPage.tsx'
import { CompletionForm } from '../appointments/CompletionForm.tsx'
import { PhotoThumb } from '../appointments/PhotoThumb.tsx'
import { PhotoViewer } from '../appointments/PhotoViewer.tsx'
import { SupplyList } from '../appointments/SupplyList.tsx'
import { useAppointment, useSaveAppointment } from '../appointments/useAppointments.ts'
import { LoadState } from '../components/LoadState.tsx'
import { usePanel } from '../usePanel.ts'
import type { CompletedWork } from './useWorks.ts'

type Props = { work: CompletedWork; canEdit: boolean; onClose: () => void }

export function WorkDetail({ work, canEdit, onClose }: Props) {
  const { timezone } = usePanel().business
  const navigate = useNavigate()
  const [enlarged, setEnlarged] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [removing, setRemoving] = useState(false)
  const { notes, photos, supplies, items, isShared, isPast, appointmentId, startAt } = work
  const name = clientName(work)
  const fileName = photoFileName(name, startAt, timezone)

  if (editing) return <EditWork appointmentId={appointmentId} onClose={onClose} onBack={() => setEditing(false)} />

  const when = isPast ? capitalize(formatDate(new Date(startAt), timezone, 'long')) : whenLabel(work, timezone)
  if (removing) return <RemoveWork work={work} when={when} onClose={onClose} onBack={() => setRemoving(false)} />

  return (
    <Modal title={name} brand subtitle={when} size="lg" onClose={onClose}>
      <ModalBody>
        {isShared && (
          <p className="surface-mist rounded-[14px] px-4 py-3.5">
            Este turno es compartido. Si hay que cambiarlo, pedíselo a quien administra el negocio.
          </p>
        )}
        {photos.length > 0 && (
          <ul className="grid grid-cols-6 gap-2.5">
            {photos.map((photo, i) => (
              // Las dos primeras, más grandes.
              <li key={photo.id} className={photos.length === 1 ? 'col-span-6' : i < 2 ? 'col-span-3' : 'col-span-2'}>
                <PhotoThumb
                  large
                  kind={photo.kind}
                  url={photo.url}
                  onOpen={() => setEnlarged(photo.id)}
                  downloadUrl={photoDownloadUrl(photos, photo, fileName)}
                />
              </li>
            ))}
          </ul>
        )}
        {notes && <p className="text-[17px] whitespace-pre-line wrap-anywhere">{notes}</p>}
        {!notes && !photos.length && <p className="text-gray">Sin notas ni fotos.</p>}
        {supplies.length > 0 && <SupplyList supplies={supplies} />}
        <ul className="border-b border-divider">
          {items.map(({ id, serviceName, professionalName, price }) => (
            <li key={id} className="flex gap-3.5 border-t border-divider py-3.5">
              <div className="min-w-0 flex-1">
                <p className="text-[17px] font-semibold wrap-anywhere">{serviceName}</p>
                <p className="text-gray">{professionalName}</p>
              </div>
              {price !== undefined && !(isPast && price === null) && (
                <span className="font-semibold tabular-nums">{price === null ? 'A definir' : formatMoney(price)}</span>
              )}
            </li>
          ))}
        </ul>
      </ModalBody>
      {(!isPast || (canEdit && !isShared)) && (
        <ModalFooter>
          {!isPast && (
            <Button
              variant="subtle"
              onClick={() => {
                const state: AppointmentLink = { day: dayOf(new Date(startAt), timezone), appointmentId }
                navigate('/panel/turnos', { state })
              }}
            >
              Ver turno
            </Button>
          )}
          {isPast && canEdit && !isShared && (
            <Button variant="subtle" onClick={() => setRemoving(true)}>
              Borrar
            </Button>
          )}
          {canEdit && !isShared && <Button onClick={() => setEditing(true)}>Editar trabajo</Button>}
        </ModalFooter>
      )}
      {enlarged && <PhotoViewer photos={photos} startId={enlarged} fileName={fileName} onClose={() => setEnlarged(null)} />}
    </Modal>
  )
}

type RemoveProps = { work: CompletedWork; when: string; onClose: () => void; onBack: () => void }

/** Solo los que se cargaron de antes: los de la agenda son parte de su turno. */
function RemoveWork({ work, when, onClose, onBack }: RemoveProps) {
  const { removePastWork } = useSaveAppointment()
  const { sending, onSubmit } = useSubmit(async () => {
    await removePastWork(work.appointmentId, work.id)
    onClose()
  })
  return (
    <Modal title="¿Borrar este trabajo?" subtitle={`${clientName(work)}, ${when.toLowerCase()}`} onClose={onClose}>
      <ModalBody>
        <p className="text-[17px] text-muted">Se borran también sus notas y sus fotos. No se puede deshacer.</p>
      </ModalBody>
      <ModalFooter>
        <Button variant="subtle" onClick={onBack}>
          Volver
        </Button>
        <form onSubmit={onSubmit}>
          <Button type="submit" variant="danger" disabled={sending}>
            {sending ? 'Borrando…' : 'Borrar trabajo'}
          </Button>
        </form>
      </ModalFooter>
    </Modal>
  )
}

/** Se edita junto con el resto del turno, que el listado no trae. */
function EditWork({ appointmentId, onClose, onBack }: { appointmentId: string; onClose: () => void; onBack: () => void }) {
  const { data, isError, refetch } = useAppointment(appointmentId)
  if (data) return <CompletionForm appointment={data} onClose={onClose} onBack={onBack} />
  return (
    <Modal title="Editar trabajo" size="lg" onClose={onClose}>
      <ModalBody>
        <LoadState failed={isError} message="No pudimos cargar el trabajo." onRetry={refetch} />
      </ModalBody>
    </Modal>
  )
}
