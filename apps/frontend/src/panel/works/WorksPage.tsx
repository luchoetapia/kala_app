import { useState } from 'react'
import { Button } from '../../common/components/Button.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { Icon } from '../../common/components/Icon.tsx'
import { Input } from '../../common/components/Input.tsx'
import type { Option } from '../../common/components/OptionList.tsx'
import { Pagination } from '../../common/components/Pagination.tsx'
import { Select } from '../../common/components/Select.tsx'
import { useDebounced } from '../../common/helpers/useDebounced.ts'
import { capitalize } from '../appointments/appointmentLabels.ts'
import { useClients } from '../clients/useClients.ts'
import { EmptyState } from '../components/EmptyState.tsx'
import { LoadState } from '../components/LoadState.tsx'
import { useProfessionals } from '../professionals/useProfessionals.ts'
import { useAllServices } from '../services/useServices.ts'
import { usePanel } from '../usePanel.ts'
import { PastWorkForm } from './PastWorkForm.tsx'
import { useWorks } from './useWorks.ts'
import { WorkCard } from './WorkCard.tsx'
import { WorkDetail } from './WorkDetail.tsx'
import { byMonth } from './workLabels.ts'

// Completa las filas con 2, 3 o 4 tarjetas.
const PAGE_SIZE = 12

type Client = { id: string; name: string }
const NO_FILTERS = { client: null as Client | null, professionalId: '', serviceId: '' }

const toOptions = (all: string, items: { id: string; name: string }[] = []): Option[] => [
  { value: '', label: all },
  ...items.map(({ id, name }) => ({ value: id, label: name })),
]

export function WorksPage() {
  const { active, business } = usePanel()
  const isOwner = business.role === 'owner'
  const [text, setText] = useState('')
  const [filters, setFilters] = useState(NO_FILTERS)
  const [page, setPage] = useState(1)
  const [adding, setAdding] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const { client, professionalId, serviceId } = filters
  const search = useDebounced(text.trim())
  const { data, isError, isPlaceholderData, refetch } = useWorks({
    page,
    pageSize: PAGE_SIZE,
    search,
    clientId: client?.id,
    professionalId: professionalId || undefined,
    serviceId: serviceId || undefined,
  })
  const { data: services } = useAllServices()

  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE))
  // Al editar, un trabajo puede dejar de coincidir con los filtros y vaciar la última página.
  if (data && !isPlaceholderData && page > pages) setPage(pages)

  const query = data?.query
  const isEmpty = data?.total === 0 && !query?.search && !query?.clientId && !query?.professionalId && !query?.serviceId
  const open = data?.items.find(({ id }) => id === openId)

  const canEdit = !active.access.readOnly && !active.isDeactivated
  const addButton = canEdit && (
    <Button onClick={() => setAdding(true)} className="max-sm:w-full">
      Cargar trabajo anterior
    </Button>
  )

  function change(next: Partial<typeof filters>) {
    setFilters({ ...filters, ...next })
    setPage(1)
  }

  return (
    <div className="flex flex-col gap-7">
      <title>{`Trabajos realizados · ${business.name}`}</title>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Heading as="h1" size="md">
          Trabajos realizados
        </Heading>
        {data && !isEmpty && addButton}
      </div>

      {!data && <LoadState failed={isError} message="No pudimos cargar los trabajos." onRetry={refetch} />}

      {isEmpty && (
        <EmptyState
          title="Todavía no hay trabajos"
          text={`Cada turno que completás queda acá, con sus notas y fotos.${canEdit ? ' También podés sumar los que hiciste antes de usar Cala y armar tu cartera desde el primer día.' : ''}`}
        >
          {addButton}
          {!canEdit && <Button to="/panel/turnos">Ir a Turnos</Button>}
        </EmptyState>
      )}

      {data && !isEmpty && (
        <>
          <div className="flex flex-wrap gap-4">
            <Input
              label="Buscar"
              type="search"
              start={<Icon name="search" className="size-5.5" />}
              placeholder="Cliente o notas"
              autoComplete="off"
              maxLength={100}
              value={text}
              onChange={(event) => {
                setText(event.target.value)
                setPage(1)
              }}
              className="min-w-0 flex-[999_1_220px]"
            />
            {/* La API no le muestra los clientes a quien está inactivo. */}
            {!active.isDeactivated && <ClientFilter value={client} onChange={(next) => change({ client: next })} />}
            {isOwner && <ProfessionalFilter value={professionalId} onChange={(id) => change({ professionalId: id })} />}
            <Select
              label="Servicio"
              searchable
              options={toOptions('Todos los servicios', services)}
              value={serviceId}
              onChange={(id) => change({ serviceId: id })}
              className="min-w-0 flex-[1_1_210px]"
            />
          </div>

          {data.total === 0 && (
            <div role="status">
              <EmptyState title="Ningún trabajo coincide" text="Probá con otro nombre o sacá los filtros.">
                <Button
                  variant="outline"
                  onClick={() => {
                    setText('')
                    change(NO_FILTERS)
                  }}
                >
                  Sacar los filtros
                </Button>
              </EmptyState>
            </div>
          )}
          {byMonth(data.items, business.timezone).map(({ month, works }) => (
            <section key={month} className="flex flex-col gap-4">
              <Heading as="h2" size="sm">
                {capitalize(month)}
              </Heading>
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(calc(50%-8px),260px),1fr))] gap-4">
                {works.map((work) => (
                  <li key={work.id}>
                    <WorkCard work={work} onOpen={() => setOpenId(work.id)} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <Pagination page={page} pages={pages} onChange={setPage} />
        </>
      )}

      {adding && <PastWorkForm onClose={() => setAdding(false)} />}
      {open && <WorkDetail key={open.id} work={open} canEdit={canEdit} onClose={() => setOpenId(null)} />}
    </div>
  )
}

/** También los archivados: pueden tener trabajos. */
function ClientFilter({ value, onChange }: { value: Client | null; onChange: (client: Client | null) => void }) {
  const [text, setText] = useState('')
  const search = useDebounced(text.trim(), 200)
  const { data, isError } = useClients({ page: 1, pageSize: 50, search, status: 'all', sort: 'name' })
  const found = data?.items ?? []
  const clients = value && !found.some(({ id }) => id === value.id) ? [value, ...found] : found

  return (
    <Select
      label="Cliente"
      searchable
      onSearch={setText}
      searching={!isError && data?.query.search !== text.trim()}
      options={toOptions('Todos los clientes', clients)}
      value={value?.id ?? ''}
      onChange={(id) => onChange(clients.find((client) => client.id === id) ?? null)}
      className="min-w-0 flex-[1_1_210px]"
    />
  )
}

function ProfessionalFilter({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  // shortcut: hasta 100 profesionales, contando los inactivos; si algún negocio tiene más, buscarlos como a los clientes.
  const { data } = useProfessionals({ page: 1, pageSize: 100, search: '', status: 'all', weekdays: [], sort: 'name' })
  return (
    <Select
      label="Profesional"
      options={toOptions('Todo el equipo', data?.items)}
      value={value}
      onChange={onChange}
      className="min-w-0 flex-[1_1_210px]"
    />
  )
}
