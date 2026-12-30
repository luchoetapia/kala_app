import { chainItems, normalizePhone } from '@kala_app/shared'
import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Button } from '../../common/components/Button.tsx'
import { Checkbox } from '../../common/components/Checkbox.tsx'
import { DateInput } from '../../common/components/DateInput.tsx'
import { Icon } from '../../common/components/Icon.tsx'
import { Input } from '../../common/components/Input.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { TimeInput } from '../../common/components/TimeInput.tsx'
import { dayOf, formatDay } from '../../common/helpers/calendar.ts'
import { formatMoney, formatTime, toInstant } from '../../common/helpers/format.ts'
import { useSubmit } from '../../common/helpers/useSubmit.ts'
import { ClientForm } from '../clients/ClientForm.tsx'
import { useSaveClient } from '../clients/useClients.ts'
import { LoadState } from '../components/LoadState.tsx'
import { type Service, useAllServices } from '../services/useServices.ts'
import { useNow } from '../useNow.ts'
import { usePanel } from '../usePanel.ts'
import { timesLabel } from './appointmentLabels.ts'
import { ClientPicker, type PickedClient } from './ClientPicker.tsx'
import { ConflictsModal } from './ConflictsModal.tsx'
import { ItemFields } from './ItemFields.tsx'
import { isValidDuration, newRow, readPrice, type Row, toRow } from './rows.ts'
import { type Appointment, type Conflict, conflictsOf, type Member, useSaveAppointment } from './useAppointments.ts'

type Props = {
  /** Sin esto, crea uno. */
  appointment?: Appointment
  /** Al guardarlo vuelve a quedar confirmado: es uno cancelado o al que no vinieron. */
  recover?: boolean
  /** Atender a alguien sin turno: empieza ahora, y el cliente es opcional. */
  walkIn?: boolean
  /** Con lo que arranca uno nuevo. */
  start: { day: string; time?: string; professionalId?: string }
  team: Member[]
  /** Con el día en que quedó. */
  onSaved: (day: string) => void
  onClose: () => void
}

export function AppointmentForm(props: Props) {
  const { data: services, isError, refetch } = useAllServices()
  const { role } = usePanel().business
  const isUsed = (id: string) => props.appointment?.items.some(({ serviceId }) => serviceId === id)
  // Uno viejo puede tener un servicio que ya no está activo.
  const available = services?.filter(({ id, isActive }) => isActive || isUsed(id))
  const title = props.walkIn ? 'Atender ahora' : props.recover ? 'Recuperar turno' : props.appointment ? 'Editar turno' : 'Nuevo turno'

  if (available?.length) return <Form {...props} title={title} services={available} />
  return (
    <Modal title={title} size="lg" onClose={props.onClose}>
      <ModalBody>
        {available ? (
          <>
            <p className="text-lg text-muted">
              {role === 'owner'
                ? 'Primero cargá al menos un servicio, con su duración y su precio.'
                : 'Todavía no hay servicios. Pedile a quien administra el negocio que los cargue.'}
            </p>
            {role === 'owner' && (
              <div>
                <Button to="/panel/servicios">Ir a Servicios</Button>
              </div>
            )}
          </>
        ) : (
          <LoadState failed={isError} message="No pudimos cargar los servicios." onRetry={refetch} />
        )}
      </ModalBody>
    </Modal>
  )
}

function Form({ appointment, recover, walkIn, start, team, onSaved, onClose, title, services }: Props & { title: string; services: Service[] }) {
  const { timezone, role } = usePanel().business
  const now = useNow()
  const today = dayOf(now, timezone)
  const saveClient = useSaveClient()
  const { create, startWalkIn, update, changeStatus } = useSaveAppointment()
  const formRef = useRef<HTMLFormElement>(null)

  // Si atiende una sola persona, no hace falta elegirla.
  const [saved] = useState(() => ({
    client: appointment?.client ? { ...appointment.client, phone: appointment.client.phone ?? '' } : null,
    day: appointment ? dayOf(new Date(appointment.startAt), timezone) : start.day,
    time: appointment ? formatTime(new Date(appointment.startAt), timezone) : (start.time ?? ''),
    rows: appointment?.items.map(toRow) ?? [newRow(start.professionalId ?? (team.length === 1 ? team[0].id : ''))],
    notes: appointment?.notes ?? '',
  }))
  const [client, setClient] = useState<PickedClient | null>(saved.client)
  const [day, setDay] = useState(saved.day)
  const [time, setTime] = useState(saved.time)
  const [rows, setRows] = useState<Row[]>(saved.rows)
  const [notes, setNotes] = useState(saved.notes)
  const [isConfirmed, setIsConfirmed] = useState(false)
  const [showErrors, setShowErrors] = useState(false)
  const [newClientName, setNewClientName] = useState<string | null>(null)
  const [conflicts, setConflicts] = useState<Conflict[] | null>(null)

  const startAt = walkIn ? now : toInstant(day, time, timezone)
  const hasTime = !Number.isNaN(startAt.getTime())
  const chained = chainItems(startAt, rows.map(({ minutes }) => ({ durationMinutes: Number(minutes) || NaN })))
  const timesOf = (from: Date, to: Date) =>
    hasTime && !Number.isNaN(to.getTime()) ? timesLabel({ startAt: from.toISOString(), endAt: to.toISOString() }, timezone) : null
  const total = rows.reduce((sum, { price }) => sum + (readPrice(price) || 0), 0)
  const summary = [timesOf(startAt, chained.at(-1)!.endAt), total > 0 && formatMoney(total)].filter(Boolean).join(' · ')

  const professionals = team.map(({ id, name }) => ({ value: id, label: name }))
  for (const { professionalId, professionalName } of appointment?.items ?? []) {
    if (!professionals.some(({ value }) => value === professionalId)) {
      professionals.push({ value: professionalId, label: `${professionalName} (inactivo)` })
    }
  }

  // Una atención sin turno previo puede no tener cliente.
  const needsClient = !client && !walkIn && !(appointment && !appointment.client)
  const phoneError = !!client && !client.id && !!client.phone.trim() && normalizePhone(client.phone) === null
  const isValid =
    !needsClient &&
    !phoneError &&
    hasTime &&
    rows.every(
      (row) => row.serviceId && row.professionalId && isValidDuration(row.minutes) && !Number.isNaN(readPrice(row.price)),
    )

  async function save(confirm: boolean) {
    let clientId = client?.id
    if (client && !clientId) {
      const created = await saveClient.create({
        name: client.name,
        phone: client.phone.trim() || null,
        email: null,
        birthDay: null,
        birthMonth: null,
        notes: null,
        acceptsReminders: false,
      })
      clientId = created.id
      // Ya existe: si el horario choca, no hay que volver a crearlo.
      setClient({ ...client, id: clientId, phone: created.phone ?? '' })
    }
    const items = rows.map(({ id, serviceId, professionalId, minutes, price }) => ({
      id,
      serviceId,
      professionalId,
      durationMinutes: Number(minutes),
      price: readPrice(price),
    }))

    try {
      if (walkIn) {
        const message = client ? `Empezaste a atender a ${client.name}.` : 'Empezaste la atención.'
        await startWalkIn({ clientId: clientId ?? null, items, confirm }, message)
      } else if (appointment) {
        const isMoved = day !== saved.day || time !== saved.time
        const { id, status } = appointment
        const willConfirm = isConfirmed && status === 'pending'
        // Solo lo que cambió: lo demás pudo haberlo editado otra persona mientras tanto.
        await update(
          id,
          {
            ...(clientId !== saved.client?.id && { clientId }),
            ...(isMoved && { startAt }),
            ...((isMoved || JSON.stringify(rows) !== JSON.stringify(saved.rows)) && { items }),
            ...(notes !== saved.notes && { notes: notes.trim() || null }),
            recover,
            confirm,
          },
          willConfirm ? undefined : recover ? 'Recuperaste el turno.' : 'Guardamos los cambios.',
        )
        if (willConfirm) await changeStatus(id, 'confirmed', 'Guardamos los cambios y confirmaste el turno.')
      } else {
        await create(
          { clientId: clientId!, startAt, items, notes: notes.trim() || null, status: isConfirmed ? 'confirmed' : 'pending', confirm },
          `Agendaste a ${client!.name} el ${formatDay(day, 'long')}, a las ${time}.`,
        )
      }
    } catch (error) {
      const found = conflictsOf(error)
      if (!found) throw error
      return setConflicts(found)
    }
    onSaved(walkIn ? today : day)
  }

  const { sending, onSubmit } = useSubmit(async () => {
    if (isValid) return save(false)
    flushSync(() => setShowErrors(true))
    formRef.current!.querySelector<HTMLElement>('[aria-invalid]')?.focus()
  })

  return (
    <>
      <Modal
        title={title}
        subtitle={walkIn ? `Empieza a las ${formatTime(now, timezone)}` : undefined}
        size="lg"
        onClose={onClose}
      >
        <form ref={formRef} onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <ModalBody>
            <ClientPicker
              client={client}
              optional={walkIn}
              onChange={setClient}
              onCreate={setNewClientName}
              showErrors={showErrors && needsClient}
              phoneError={showErrors && phoneError}
            />
            {!walkIn && (
              <div className="grid grid-cols-[3fr_2fr] gap-3 sm:grid-cols-2">
                <DateInput
                  label="Día"
                  today={today}
                  value={day}
                  onChange={setDay}
                  error={showErrors && Number.isNaN(Date.parse(day)) ? 'Poné una fecha, como 5/1.' : undefined}
                />
                <TimeInput
                  label="Hora"
                  value={time}
                  onChange={setTime}
                  error={showErrors && Number.isNaN(toInstant('2027-01-01', time, timezone).getTime()) ? 'Poné a qué hora empieza.' : undefined}
                />
              </div>
            )}
            {rows.map((row, i) => (
              <ItemFields
                key={row.key}
                row={row}
                onChange={(next) => setRows(rows.map((other) => (other === row ? next : other)))}
                services={services}
                professionals={role === 'owner' ? professionals : undefined}
                times={timesOf(chained[i].startAt, chained[i].endAt)}
                number={rows.length > 1 ? i + 1 : undefined}
                onRemove={() => setRows(rows.filter((other) => other !== row))}
                showErrors={showErrors}
              />
            ))}
            {!walkIn && (
              <>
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
                <Input
                  label="Notas"
                  optional
                  multiline="grow"
                  maxLength={2000}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                />
                {(!appointment || appointment.status === 'pending') && (
                  <Checkbox
                    boxed
                    checked={isConfirmed}
                    onChange={(event) => setIsConfirmed(event.target.checked)}
                    description="Si no, queda sin confirmar. En los dos casos ocupa el horario."
                  >
                    Ya está confirmado
                  </Checkbox>
                )}
              </>
            )}
          </ModalBody>
          <ModalFooter>
            {summary && (
              <p role="status" className="flex flex-1 items-center font-semibold tabular-nums max-sm:basis-full">
                {summary}
              </p>
            )}
            <Button variant="subtle" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={sending}>
              {sending ? 'Guardando…' : walkIn ? 'Empezar' : recover ? 'Recuperar turno' : appointment ? 'Guardar cambios' : 'Agendar turno'}
            </Button>
          </ModalFooter>
        </form>
      </Modal>
      {/* Fuera del formulario, para que enviarlos no envíe también el turno. */}
      {newClientName !== null && (
        <ClientForm
          initialName={newClientName}
          onCreated={({ id, name, phone }) => setClient({ id, name, phone: phone ?? '' })}
          onClose={() => setNewClientName(null)}
        />
      )}
      {conflicts && (
        <ConflictsModal
          conflicts={conflicts}
          subtitle={`${client?.name ?? 'Sin cliente'}, ${formatDay(day, 'long')}`}
          team={team}
          items={appointment?.items}
          text="Si ya lo tenías en cuenta, podés seguir igual."
          backLabel={walkIn ? 'Volver' : undefined}
          action={walkIn ? 'Empezar igual' : recover ? 'Recuperar igual' : appointment ? 'Guardar igual' : 'Agendar igual'}
          onConfirm={() => save(true)}
          onChangeTime={() => setConflicts(null)}
          onClose={() => setConflicts(null)}
        />
      )}
    </>
  )
}
