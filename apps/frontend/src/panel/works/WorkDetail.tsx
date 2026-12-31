import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '../../common/components/Button.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { dayOf } from '../../common/helpers/calendar.ts'
import { formatMoney } from '../../common/helpers/format.ts'
import { clientName, photoDownloadUrl, photoFileName, whenLabel } from '../appointments/appointmentLabels.ts'
import type { AppointmentLink } from '../appointments/AppointmentsPage.tsx'
import { CompletionForm } from '../appointments/CompletionForm.tsx'
import { PhotoThumb } from '../appointments/PhotoThumb.tsx'
import { PhotoViewer } from '../appointments/PhotoViewer.tsx'
import { useAppointment } from '../appointments/useAppointments.ts'
import { LoadState } from '../components/LoadState.tsx'
import { usePanel } from '../usePanel.ts'
import type { CompletedWork } from './useWorks.ts'

type Props = { work: CompletedWork; canEdit: boolean; onClose: () => void }

export function WorkDetail({ work, canEdit, onClose }: Props) {
  const { timezone } = usePanel().business
  const navigate = useNavigate()
  const [enlarged, setEnlarged] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const { notes, photos, items, isShared, appointmentId, startAt } = work
  const name = clientName(work)
  const fileName = photoFileName(name, startAt, timezone)

  if (editing) return <EditWork appointmentId={appointmentId} onClose={onClose} onBack={() => setEditing(false)} />

  return (
    <Modal title={name} brand subtitle={whenLabel(work, timezone)} size="lg" onClose={onClose}>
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
        <ul className="border-b border-divider">
          {items.map(({ id, serviceName, professionalName, price }) => (
            <li key={id} className="flex gap-3.5 border-t border-divider py-3.5">
              <div className="min-w-0 flex-1">
                <p className="text-[17px] font-semibold wrap-anywhere">{serviceName}</p>
                <p className="text-gray">{professionalName}</p>
              </div>
              {price !== undefined && (
                <span className="font-semibold tabular-nums">{price === null ? 'A definir' : formatMoney(price)}</span>
              )}
            </li>
          ))}
        </ul>
      </ModalBody>
      <ModalFooter>
        <Button
          variant="subtle"
          onClick={() => {
            const state: AppointmentLink = { day: dayOf(new Date(startAt), timezone), appointmentId }
            navigate('/panel/turnos', { state })
          }}
        >
          Ver turno
        </Button>
        {canEdit && !isShared && <Button onClick={() => setEditing(true)}>Editar trabajo</Button>}
      </ModalFooter>
      {enlarged && (
        <PhotoViewer
          photos={photos}
          startId={enlarged}
          fileName={fileName}
          onClose={() => setEnlarged(null)}
        />
      )}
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
