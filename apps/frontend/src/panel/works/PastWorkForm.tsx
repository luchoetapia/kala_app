import { MAX_PHOTOS, MAX_WORK_NOTES, normalizePhone } from '@kala_app/shared'
import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Button } from '../../common/components/Button.tsx'
import { DateInput } from '../../common/components/DateInput.tsx'
import { Icon } from '../../common/components/Icon.tsx'
import { Input } from '../../common/components/Input.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { useSubmit } from '../../common/helpers/useSubmit.ts'
import { alertService } from '../../common/services/alertService.ts'
import { failedPhotosLabel } from '../appointments/appointmentLabels.ts'
import { ClientPicker, type PickedClient } from '../appointments/ClientPicker.tsx'
import type { Photo } from '../appointments/completion.ts'
import { ItemFields } from '../appointments/ItemFields.tsx'
import { PhotosField } from '../appointments/PhotosField.tsx'
import { newRow, readPrice } from '../appointments/rows.ts'
import { type Member, useSaveAppointment, useTeam } from '../appointments/useAppointments.ts'
import { ClientForm } from '../clients/ClientForm.tsx'
import { useSaveClient } from '../clients/useClients.ts'
import { LoadState } from '../components/LoadState.tsx'
import { type Service, useAllServices } from '../services/useServices.ts'
import { useToday } from '../useNow.ts'
import { usePanel } from '../usePanel.ts'

const TITLE = 'Cargar trabajo anterior'

/** Suma a la cartera algo que se hizo antes de usar Cala. */
export function PastWorkForm({ onClose }: { onClose: () => void }) {
  const isOwner = usePanel().business.role === 'owner'
  const services = useAllServices()
  const team = useTeam()
  // Al cargar varios seguidos suelen ser de los mismos días y de la misma persona.
  const [start, setStart] = useState({ count: 0, day: '', professionalId: '' })
  const available = services.data?.filter(({ isActive }) => isActive)

  if (available?.length && team.data?.length) {
    return (
      <Form
        key={start.count}
        services={available}
        team={team.data}
        start={start}
        onSaved={(next) => (next ? setStart({ ...next, count: start.count + 1 }) : onClose())}
        onClose={onClose}
      />
    )
  }

  const missing = !available || !team.data ? null : !team.data.length ? 'team' : 'services'
  return (
    <Modal title={TITLE} size="lg" onClose={onClose}>
      <ModalBody>
        {!missing && (
          <LoadState
            failed={services.isError || team.isError}
            message="No pudimos preparar el formulario."
            onRetry={() => {
              if (services.isError) services.refetch()
              if (team.isError) team.refetch()
            }}
          />
        )}
        {missing === 'team' && (
          <p className="text-lg text-muted">
            {isOwner
              ? 'Primero cargá quién atiende. Si atendés vos, agregate como profesional.'
              : 'Para cargar trabajos necesitás una ficha de profesional. Pedísela a quien administra el negocio.'}
          </p>
        )}
        {missing === 'services' && (
          <p className="text-lg text-muted">
            {isOwner
              ? 'Primero cargá al menos un servicio.'
              : 'Todavía no hay servicios. Pedile a quien administra el negocio que los cargue.'}
          </p>
        )}
        {missing && isOwner && (
          <div>
            <Button to={missing === 'team' ? '/panel/profesionales' : '/panel/servicios'}>
              {missing === 'team' ? 'Ir a Profesionales' : 'Ir a Servicios'}
            </Button>
          </div>
        )}
      </ModalBody>
    </Modal>
  )
}

type Start = { day: string; professionalId: string }
type FormProps = {
  services: Service[]
  team: Member[]
  start: Start
  /** Con datos para seguir con otro; sin nada, si ya terminó. */
  onSaved: (next?: Start) => void
  onClose: () => void
}

function Form({ services, team, start, onSaved, onClose }: FormProps) {
  const isOwner = usePanel().business.role === 'owner'
  const today = useToday()
  const saveClient = useSaveClient()
  const { createPastWork } = useSaveAppointment()
  const formRef = useRef<HTMLFormElement>(null)
  const [client, setClient] = useState<PickedClient | null>(null)
  const [day, setDay] = useState(start.day)
  // Si atiende una sola persona, no hace falta elegirla.
  const [rows, setRows] = useState(() => [newRow(start.professionalId || (team.length === 1 ? team[0].id : ''))])
  const [notes, setNotes] = useState('')
  const [photos, setPhotos] = useState<Photo[]>([])
  const [isPreparing, setIsPreparing] = useState(false)
  const [showErrors, setShowErrors] = useState(false)
  const [newClientName, setNewClientName] = useState<string | null>(null)

  // Libera las vistas previas al cerrar.
  const previews = useRef<string[]>([])
  useEffect(() => () => previews.current.forEach((url) => URL.revokeObjectURL(url)), [])

  const dayError = Number.isNaN(Date.parse(day))
    ? 'Poné qué día fue, como 5/8/2026.'
    : day > today
      ? 'Tiene que ser un día que ya pasó.'
      : undefined
  const phoneError = !!client && !client.id && !!client.phone.trim() && normalizePhone(client.phone) === null
  const isValid =
    !dayError && !phoneError && rows.every((row) => row.serviceId && row.professionalId && !Number.isNaN(readPrice(row.price)))

  async function save(addAnother: boolean) {
    let clientId = client?.id
    if (client && !clientId) {
      const created = await saveClient.createQuick(client.name, client.phone)
      clientId = created.id
      // Ya existe: si falla lo demás, no hay que volver a crearlo.
      setClient({ ...client, id: clientId, phone: created.phone ?? '' })
    }
    const items = rows.map(({ serviceId, professionalId, price }) => ({ serviceId, professionalId, price: readPrice(price) }))
    const failed = await createPastWork({ clientId: clientId ?? null, date: day, items, notes: notes.trim() || null }, photos)
    if (failed) alertService.warning(failedPhotosLabel(failed))
    else alertService.success(client ? `Sumaste un trabajo de ${client.name}.` : 'Sumaste el trabajo.')
    onSaved(addAnother ? { day, professionalId: rows[0].professionalId } : undefined)
  }

  // Los dos botones guardan: el que se tocó dice cómo sigue.
  const addAnother = useRef(false)
  const { sending, onSubmit } = useSubmit(async () => {
    if (isValid) return save(addAnother.current)
    flushSync(() => setShowErrors(true))
    formRef.current!.querySelector<HTMLElement>('[aria-invalid]')?.focus()
  })
  const isBusy = sending || isPreparing

  return (
    <>
      <Modal title={TITLE} subtitle="Se suma a tus trabajos, pero no a la agenda." size="lg" onClose={onClose}>
        <form ref={formRef} onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <ModalBody>
            <ClientPicker
              client={client}
              optional
              onChange={setClient}
              onCreate={setNewClientName}
              showErrors={false}
              phoneError={showErrors && phoneError}
            />
            <DateInput
              label="Día"
              today={today}
              isPast
              value={day}
              onChange={setDay}
              help="Si no te acordás, poné uno aproximado."
              error={showErrors ? dayError : undefined}
            />
            {rows.map((row, i) => (
              <ItemFields
                key={row.key}
                isPast
                row={row}
                onChange={(next) => setRows(rows.map((other) => (other === row ? next : other)))}
                services={services}
                professionals={isOwner ? team.map(({ id, name }) => ({ value: id, label: name })) : undefined}
                number={rows.length > 1 ? i + 1 : undefined}
                onRemove={() => setRows(rows.filter((other) => other !== row))}
                showErrors={showErrors}
              />
            ))}
            <Button
              variant="subtle"
              size="sm"
              disabled={rows.length >= 20}
              onClick={() => setRows([...rows, newRow(rows.at(-1)!.professionalId)])}
              className="gap-2 self-start"
            >
              <Icon name="plus" className="size-5" />
              Agregar otro servicio
            </Button>
            <div className="flex flex-col gap-4.5 border-t border-divider pt-5">
              <PhotosField
                photos={photos}
                room={MAX_PHOTOS - photos.length}
                onAdd={(added) => {
                  previews.current.push(...added.flatMap(({ url }) => url ?? []))
                  setPhotos((current) => [...current, ...added])
                }}
                onRemove={(photo) => setPhotos(photos.filter((other) => other !== photo))}
                onPreparing={setIsPreparing}
              />
              <Input
                label="Notas"
                optional
                multiline
                rows={3}
                maxLength={MAX_WORK_NOTES}
                placeholder="Qué se hizo, productos, colores, lo que quieras recordar"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </div>
          </ModalBody>
          <ModalFooter>
            <Button
              variant="subtle"
              disabled={isBusy}
              // No es `submit`: Enter usaría el primero, y tiene que guardar y nada más.
              onClick={() => {
                addAnother.current = true
                formRef.current!.requestSubmit()
              }}
              className="max-sm:w-full"
            >
              Guardar y cargar otro
            </Button>
            <Button
              type="submit"
              disabled={isBusy}
              onClick={() => {
                addAnother.current = false
              }}
              className="max-sm:w-full"
            >
              {sending ? 'Guardando…' : 'Guardar trabajo'}
            </Button>
          </ModalFooter>
        </form>
      </Modal>
      {/* Fuera del formulario, para que enviarlo no envíe también el trabajo. */}
      {newClientName !== null && (
        <ClientForm
          initialName={newClientName}
          onCreated={({ id, name, phone }) => setClient({ id, name, phone: phone ?? '' })}
          onClose={() => setNewClientName(null)}
        />
      )}
    </>
  )
}
