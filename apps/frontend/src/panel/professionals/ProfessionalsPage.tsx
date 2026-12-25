import type { ProfessionalsQuery } from '@kala_app/shared'
import { useState } from 'react'
import { Navigate } from 'react-router'
import { Button } from '../../common/components/Button.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { Icon } from '../../common/components/Icon.tsx'
import { Input } from '../../common/components/Input.tsx'
import { Pagination } from '../../common/components/Pagination.tsx'
import { Select } from '../../common/components/Select.tsx'
import { formatList } from '../../common/helpers/format.ts'
import { useDebounced } from '../../common/helpers/useDebounced.ts'
import { EmptyState } from '../components/EmptyState.tsx'
import { LoadState } from '../components/LoadState.tsx'
import { usePanel } from '../usePanel.ts'
import { LimitModal } from './LimitModal.tsx'
import { ProfessionalCard } from './ProfessionalCard.tsx'
import { ProfessionalDetail } from './ProfessionalDetail.tsx'
import { ProfessionalForm } from './ProfessionalForm.tsx'
import { TimeOffForm } from './TimeOffForm.tsx'
import { type ListedProfessional, useProfessionals, useTeamSummary } from './useProfessionals.ts'
import { WEEKDAYS, weekdayNames } from './weekdays.ts'

// Completa las filas con 2, 3 o 4 tarjetas.
const PAGE_SIZE = 12

type Filters = Pick<ProfessionalsQuery, 'status' | 'weekdays' | 'sort'>
const NO_FILTERS = { status: 'all', weekdays: [] } satisfies Partial<Filters>

const statusOptions: { value: Filters['status']; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'active', label: 'Activos' },
  { value: 'inactive', label: 'Inactivos' },
]

const sortOptions: { value: Filters['sort']; label: string }[] = [
  { value: 'name', label: 'Nombre, de la A a la Z' },
  { value: '-name', label: 'Nombre, de la Z a la A' },
]

function countLabel(total: number, { status, weekdays }: ProfessionalsQuery) {
  if (!total) return 'Ningún profesional coincide con lo que buscás.'
  const one = total === 1
  const state = { all: '', active: one ? ' activo' : ' activos', inactive: one ? ' inactivo' : ' inactivos' }[status]
  const days = weekdays.length ? ` que ${one ? 'atiende' : 'atienden'} ${formatList(weekdayNames(weekdays))}` : ''
  return `${total} ${one ? 'profesional' : 'profesionales'}${state}${days}`
}

type Open =
  | { view: 'detail' | 'timeOff'; professional: ListedProfessional }
  | { view: 'form'; id?: string; asMe?: boolean }
  | { view: 'limit'; limit: number; goal: string }

export function ProfessionalsPage() {
  // La API tampoco responde estas consultas a una profesional.
  return usePanel().business.role === 'owner' ? <Team /> : <Navigate to="/panel" replace />
}

function Team() {
  const { business } = usePanel()
  const [text, setText] = useState('')
  const [filters, setFilters] = useState<Filters>({ ...NO_FILTERS, sort: 'name' })
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState<Open | null>(null)
  const search = useDebounced(text.trim())
  const { data, isError, isPlaceholderData, refetch } = useProfessionals({ page, pageSize: PAGE_SIZE, search, ...filters })
  const { data: summary } = useTeamSummary()

  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE))
  // Al editar, alguien puede dejar de coincidir con los filtros y vaciar la última página.
  if (data && !isPlaceholderData && page > pages) setPage(pages)

  const isFiltered = data && (data.query.search || data.query.status !== 'all' || data.query.weekdays.length > 0)
  const isEmpty = data?.total === 0 && !isFiltered
  const canBeMe = summary?.includesMe === false
  const close = () => setOpen(null)

  function change(next: Partial<Filters>) {
    setFilters({ ...filters, ...next })
    setPage(1)
  }

  function add(asMe = false) {
    const isFull = summary && summary.active >= summary.limit
    const goal = asMe ? 'Para agregarte' : 'Para agregar otro'
    setOpen(isFull ? { view: 'limit', limit: summary.limit, goal } : { view: 'form', asMe })
  }

  return (
    <div className="flex max-w-[1200px] flex-col gap-7">
      <title>{`Profesionales · ${business.name}`}</title>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <Heading as="h1" size="md">
            Profesionales
          </Heading>
          {summary && (
            <p className="text-muted">
              {summary.active} de {summary.limit} profesionales activos
            </p>
          )}
        </div>
        {data && !isEmpty && (
          <div className="flex flex-wrap gap-3 max-sm:w-full">
            {canBeMe && (
              <Button variant="subtle" onClick={() => add(true)} className="max-sm:w-full">
                Agregarme como profesional
              </Button>
            )}
            <Button onClick={() => add()} className="max-sm:w-full">
              Nuevo profesional
            </Button>
          </div>
        )}
      </div>

      {!data && <LoadState failed={isError} message="No pudimos cargar tus profesionales." onRetry={refetch} />}

      {isEmpty && (
        <EmptyState
          title="Todavía no hay profesionales"
          text="Para cargar turnos hace falta al menos una persona que atienda. Si atendés vos, empezá por agregarte."
        >
          <Button onClick={() => add(true)}>Agregarme como profesional</Button>
          <Button variant="subtle" onClick={() => add()}>
            Agregar a otra persona
          </Button>
        </EmptyState>
      )}

      {data && !isEmpty && (
        <>
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap gap-4">
              <Input
                label="Buscar"
                type="search"
                start={<Icon name="search" className="size-5.5" />}
                placeholder="Nombre o teléfono"
                autoComplete="off"
                maxLength={100}
                value={text}
                onChange={(event) => {
                  setText(event.target.value)
                  setPage(1)
                }}
                className="min-w-0 flex-[999_1_260px]"
              />
              <Select
                label="Estado"
                options={statusOptions}
                value={filters.status}
                onChange={(event) => change({ status: event.target.value as Filters['status'] })}
                className="min-w-0 flex-[1_1_140px]"
              />
              <Select
                label="Ordenar por"
                options={sortOptions}
                value={filters.sort}
                onChange={(event) => change({ sort: event.target.value as Filters['sort'] })}
                className="min-w-0 flex-[1_1_250px]"
              />
            </div>
            <fieldset>
              <legend className="mb-2 font-semibold">Días que atiende</legend>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAYS.map(({ value, short, label }) => {
                  const chosen = filters.weekdays.includes(value)
                  return (
                    <Button
                      key={value}
                      variant={chosen ? 'selected' : 'outline'}
                      size="icon"
                      aria-label={label}
                      aria-pressed={chosen}
                      onClick={() =>
                        change({
                          weekdays: chosen
                            ? filters.weekdays.filter((day) => day !== value)
                            : [...filters.weekdays, value].sort(),
                        })
                      }
                      className="sm:min-w-16"
                    >
                      {short}
                    </Button>
                  )
                })}
              </div>
            </fieldset>
          </div>
          <p role="status" className="-my-2 text-muted">
            {countLabel(data.total, data.query)}
          </p>
          {data.total ? (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,290px),1fr))] gap-4">
              {data.items.map((professional) => (
                <li key={professional.id}>
                  <ProfessionalCard
                    professional={professional}
                    onOpen={() => setOpen({ view: 'detail', professional })}
                    onEdit={() => setOpen({ view: 'form', id: professional.id })}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <Button
              variant="outline"
              onClick={() => {
                setText('')
                change(NO_FILTERS)
              }}
              className="self-start"
            >
              Borrar los filtros
            </Button>
          )}
          <Pagination page={page} pages={pages} onChange={setPage} />
        </>
      )}

      {open?.view === 'detail' && (
        <ProfessionalDetail
          professional={open.professional}
          onClose={close}
          onEdit={() => setOpen({ view: 'form', id: open.professional.id })}
          onAddTimeOff={() => setOpen({ ...open, view: 'timeOff' })}
          onLimit={(limit) => setOpen({ view: 'limit', limit, goal: `Para activar a ${open.professional.name}` })}
        />
      )}
      {open?.view === 'form' && (
        <ProfessionalForm
          id={open.id}
          asMe={open.asMe}
          canBeMe={canBeMe}
          onClose={close}
          onLimit={(limit) => setOpen({ view: 'limit', limit, goal: 'Para agregar otro' })}
        />
      )}
      {open?.view === 'timeOff' && (
        <TimeOffForm
          professional={open.professional}
          onClose={close}
          onBack={() => setOpen({ ...open, view: 'detail' })}
        />
      )}
      {open?.view === 'limit' && <LimitModal limit={open.limit} goal={open.goal} onClose={close} />}
    </div>
  )
}
