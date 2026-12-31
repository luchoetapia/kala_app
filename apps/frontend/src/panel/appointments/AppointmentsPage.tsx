import { useState } from 'react'
import { useLocation } from 'react-router'
import { Button } from '../../common/components/Button.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { Select } from '../../common/components/Select.tsx'
import { formatDay, mondayOf } from '../../common/helpers/calendar.ts'
import { useMediaQuery } from '../../common/helpers/useMediaQuery.ts'
import { EmptyState } from '../components/EmptyState.tsx'
import { LoadState } from '../components/LoadState.tsx'
import { useToday } from '../useNow.ts'
import { usePanel } from '../usePanel.ts'
import { spanOn, weekOf } from './agenda.ts'
import { AgendaNav } from './AgendaNav.tsx'
import { AppointmentCard } from './AppointmentCard.tsx'
import { AppointmentDetail } from './AppointmentDetail.tsx'
import { AppointmentForm } from './AppointmentForm.tsx'
import { CancelledModal } from './CancelledModal.tsx'
import { type Column, DayGrid } from './DayGrid.tsx'
import { type Appointment, useWeek } from './useAppointments.ts'
import { WeekGrid } from './WeekGrid.tsx'

const MODES = [
  { value: 'day', label: 'Día' },
  { value: 'week', label: 'Semana' },
] as const

type Open =
  | { view: 'detail'; appointment: Appointment }
  | { view: 'form'; appointment?: Appointment; recover?: boolean; walkIn?: boolean; time?: string; professionalId?: string }
  | { view: 'cancelled' }

/** Para llegar desde otra pantalla a un turno, ya abierto. */
export type AppointmentLink = { day: string; appointmentId: string }

export function AppointmentsPage() {
  const { active, business } = usePanel()
  const isOwner = business.role === 'owner'
  const today = useToday()
  const link = useLocation().state as AppointmentLink | null
  const [linkedId, setLinkedId] = useState(link?.appointmentId)
  const [day, setDay] = useState(link?.day ?? today)
  const [chosenMode, setMode] = useState<'day' | 'week'>('day')
  const [professionalId, setProfessionalId] = useState('all')
  const [open, setOpen] = useState<Open | null>(null)
  // En el celular no entran las columnas: siempre es la lista de un día.
  const isWide = useMediaQuery('(min-width: 1024px)')
  const mode = isWide ? chosenMode : 'day'
  const days = weekOf(mondayOf(day))
  const { appointments, team: teamQuery } = useWeek(days[0])

  if (linkedId && appointments.data) {
    const linked = appointments.data.find(({ id }) => id === linkedId)
    setLinkedId(undefined)
    if (linked) setOpen({ view: 'detail', appointment: linked })
  }

  const team = teamQuery.data
  // La API ya le da a cada profesional solo lo suyo.
  const isVisible = ({ items }: Appointment) => professionalId === 'all' || items.some((item) => item.professionalId === professionalId)
  const visible = appointments.data?.filter(isVisible)
  const on = (date: string) => visible?.filter((appointment) => spanOn(appointment, date, business.timezone)) ?? []
  const agendaOf = (date: string) => on(date).filter(({ status }) => status !== 'cancelled')
  const agenda = agendaOf(day)
  const cancelled = on(day).filter(({ status }) => status === 'cancelled')

  const canEdit = !active.access.readOnly && !!team?.length
  const close = () => setOpen(null)
  const openDetail = (appointment: Appointment) => setOpen({ view: 'detail', appointment })
  const filtered = professionalId === 'all' ? undefined : professionalId

  const columns: Column[] = (team ?? []).map((member) => ({ id: member.id, name: member.name, member }))
  for (const item of agenda.flatMap(({ items }) => items)) {
    // Sin precio es de otra persona: a una profesional no se le muestra su columna.
    if (item.price === undefined || !spanOn(item, day, business.timezone) || columns.some(({ id }) => id === item.professionalId)) continue
    columns.push({ id: item.professionalId, name: item.professionalName })
  }

  const isEmptyTeam = team?.length === 0 && !active.isDeactivated && !appointments.data?.length

  return (
    <div className="flex max-w-[1400px] flex-col gap-6">
      <title>{`Turnos · ${business.name}`}</title>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Heading as="h1" size="md">
          Turnos
        </Heading>
        {canEdit && (
          <div className="flex flex-wrap gap-3 max-sm:w-full">
            <Button
              variant="subtle"
              onClick={() => setOpen({ view: 'form', walkIn: true, professionalId: filtered })}
              className="max-sm:flex-1 max-sm:px-3!"
            >
              Atender ahora
            </Button>
            <Button onClick={() => setOpen({ view: 'form', professionalId: filtered })} className="max-sm:flex-1 max-sm:px-3!">
              Nuevo turno
            </Button>
          </div>
        )}
      </div>

      {(!team || !appointments.data) && (appointments.isError || teamQuery.isError || !team) && (
        <LoadState
          failed={appointments.isError || teamQuery.isError}
          message="No pudimos cargar la agenda."
          onRetry={() => {
            if (appointments.isError) appointments.refetch()
            if (teamQuery.isError) teamQuery.refetch()
          }}
        />
      )}

      {isEmptyTeam && (
        <EmptyState
          title={isOwner ? 'Primero cargá quién atiende' : 'Todavía no tenés agenda'}
          text={
            isOwner
              ? 'Cada turno es con alguien del equipo. Si atendés vos, agregate como profesional.'
              : 'Para tener turnos necesitás una ficha de profesional. Pedísela a quien administra el negocio.'
          }
        >
          {isOwner && <Button to="/panel/profesionales">Ir a Profesionales</Button>}
        </EmptyState>
      )}

      {team && !isEmptyTeam && !(appointments.isError && !appointments.data) && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3.5">
            <AgendaNav day={day} today={today} mode={mode} onChange={setDay} />
            <div className="flex items-center gap-3 max-sm:w-full">
              {isOwner && team.length > 1 && (
                <Select
                  compact
                  label="Profesional"
                  options={[{ value: 'all', label: 'Todo el equipo' }, ...team.map(({ id, name }) => ({ value: id, label: name }))]}
                  value={professionalId}
                  onChange={setProfessionalId}
                  className="max-sm:w-full sm:w-56"
                />
              )}
              {isWide && (
                <div role="group" aria-label="Vista" className="flex gap-1.5">
                  {MODES.map(({ value, label }) => (
                    <Button
                      key={value}
                      variant={mode === value ? 'selected' : 'outline'}
                      size="sm"
                      aria-pressed={mode === value}
                      onClick={() => setMode(value)}
                    >
                      {label}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {!isWide && (
            <div role="group" aria-label="Días de la semana" className="grid grid-cols-7 gap-1">
              {days.map((date) => (
                <button
                  key={date}
                  type="button"
                  aria-label={formatDay(date, 'long')}
                  aria-pressed={date === day}
                  aria-current={date === today ? 'date' : undefined}
                  onClick={() => setDay(date)}
                  className={`min-h-15 cursor-pointer rounded-xl border text-lg leading-tight font-semibold ${date === day ? 'border-brand-edge bg-brand text-on-brand' : date === today ? 'border-current' : 'border-line'}`}
                >
                  <span className="block text-sm font-medium">{formatDay(date, 'short').split(' ')[0]}</span>
                  {Number(date.slice(8))}
                </button>
              ))}
            </div>
          )}

          {mode === 'day' && visible && !agenda.length && (
            <div className="surface-mist flex flex-col gap-1 rounded-2xl px-6 py-5.5">
              <Heading as="h2" size="sm">
                Todavía no hay turnos para este día
              </Heading>
              {canEdit && (
                <p className="text-[17px] text-muted">
                  {isWide ? 'Tocá un horario de la agenda o Nuevo turno para cargar uno.' : 'Tocá Nuevo turno para cargar uno.'}
                </p>
              )}
            </div>
          )}
          {mode === 'day' && cancelled.length > 0 && (
            <Button variant="text" size="sm" onClick={() => setOpen({ view: 'cancelled' })} className="-my-3 self-start">
              {cancelled.length === 1 ? 'Ver 1 turno cancelado' : `Ver ${cancelled.length} turnos cancelados`}
            </Button>
          )}
          {!visible && <p className="text-muted">Cargando los turnos…</p>}

          {mode === 'week' && (
            <WeekGrid
              days={days}
              today={today}
              team={filtered ? team.filter(({ id }) => id === filtered) : team}
              appointmentsOf={visible ? agendaOf : () => []}
              onOpen={openDetail}
              onOpenDay={(date) => {
                setDay(date)
                setMode('day')
              }}
            />
          )}
          {mode === 'day' && isWide && columns.length > 0 && (
            <DayGrid
              day={day}
              columns={filtered ? columns.filter(({ id }) => id === filtered) : columns}
              appointments={agenda}
              onOpen={openDetail}
              onCreate={canEdit ? (time, id) => setOpen({ view: 'form', time, professionalId: id }) : undefined}
            />
          )}
          {!isWide && agenda.length > 0 && (
            <ul className="flex flex-col gap-2.5">
              {agenda.map((appointment) => (
                <li key={appointment.id}>
                  <AppointmentCard appointment={appointment} onOpen={() => openDetail(appointment)} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {open?.view === 'detail' && (
        <AppointmentDetail
          key={open.appointment.id}
          appointment={open.appointment}
          team={team ?? []}
          onClose={close}
          onEdit={canEdit ? (appointment, recover) => setOpen({ view: 'form', appointment, recover }) : undefined}
        />
      )}
      {open?.view === 'form' && (
        <AppointmentForm
          appointment={open.appointment}
          recover={open.recover}
          walkIn={open.walkIn}
          start={{ day, time: open.time, professionalId: open.professionalId }}
          team={team ?? []}
          onSaved={(savedDay) => {
            setDay(savedDay)
            close()
          }}
          onClose={close}
        />
      )}
      {open?.view === 'cancelled' && <CancelledModal day={day} appointments={cancelled} onOpen={openDetail} onClose={close} />}
    </div>
  )
}
