import type { Client, ClientsQuery } from '@kala_app/shared'
import { useState } from 'react'
import { Button } from '../../common/components/Button.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { Icon } from '../../common/components/Icon.tsx'
import { Input } from '../../common/components/Input.tsx'
import { Pagination } from '../../common/components/Pagination.tsx'
import { Select } from '../../common/components/Select.tsx'
import { useDebounced } from '../../common/helpers/useDebounced.ts'
import { EmptyState } from '../components/EmptyState.tsx'
import { LoadState } from '../components/LoadState.tsx'
import { usePanel } from '../usePanel.ts'
import { ClientCard } from './ClientCard.tsx'
import { ClientDetail } from './ClientDetail.tsx'
import { ClientForm } from './ClientForm.tsx'
import { CustomFieldForm } from './CustomFieldForm.tsx'
import { CustomFieldsModal } from './CustomFieldsModal.tsx'
import { useClientCount, useClients } from './useClients.ts'
import type { CustomField } from './useCustomFields.ts'

// Completa las filas con 2, 3 o 4 tarjetas.
const PAGE_SIZE = 12

type Filters = Pick<ClientsQuery, 'status' | 'sort'>

const statusOptions: { value: Filters['status']; label: string }[] = [
  { value: 'active', label: 'Activos' },
  { value: 'archived', label: 'Archivados' },
  { value: 'all', label: 'Todos' },
]

const sortOptions: { value: Filters['sort']; label: string }[] = [
  { value: 'name', label: 'Nombre, de la A a la Z' },
  { value: '-name', label: 'Nombre, de la Z a la A' },
  { value: 'recent', label: 'Más recientes' },
]

function countLabel(total: number, { status }: ClientsQuery) {
  if (!total) return 'Ningún cliente coincide con lo que buscás.'
  const one = total === 1
  const state = { all: '', active: one ? ' activo' : ' activos', archived: one ? ' archivado' : ' archivados' }[status]
  return `${total} ${one ? 'cliente' : 'clientes'}${state}`
}

type Open =
  | { view: 'detail'; client: Client }
  | { view: 'form'; client?: Client }
  | { view: 'fields' }
  | { view: 'field'; field?: CustomField }

export function ClientsPage() {
  const { active, business } = usePanel()
  // La API tampoco le responde estas consultas.
  if (!active.isDeactivated) return <Clients />
  return (
    <>
      <title>{`Clientes · ${business.name}`}</title>
      <EmptyState title="No podés ver los clientes" text="Tu ficha de profesional está inactiva. Hablá con la dueña del negocio si es un error." />
    </>
  )
}

function Clients() {
  const { active, business } = usePanel()
  const canEdit = !active.access.readOnly
  const [text, setText] = useState('')
  const [filters, setFilters] = useState<Filters>({ status: 'active', sort: 'name' })
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState<Open | null>(null)
  const search = useDebounced(text.trim())
  const { data, isError, isPlaceholderData, refetch } = useClients({ page, pageSize: PAGE_SIZE, search, ...filters })

  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE))
  // Al editar, alguien puede dejar de coincidir con los filtros y vaciar la última página.
  if (data && !isPlaceholderData && page > pages) setPage(pages)

  // Sin activos puede haber archivados: recién sin ninguno se muestra cómo empezar.
  const noneListed = data?.total === 0 && !data.query.search && data.query.status === 'active'
  const { data: count } = useClientCount(noneListed)
  const isEmpty = noneListed && count === 0
  const close = () => setOpen(null)

  const customize = canEdit && business.role === 'owner' && (
    <Button variant="subtle" onClick={() => setOpen({ view: 'fields' })} className="max-sm:w-full">
      Personalizar ficha
    </Button>
  )

  function change(next: Partial<Filters>) {
    setFilters({ ...filters, ...next })
    setPage(1)
  }

  return (
    <div className="flex max-w-[1200px] flex-col gap-7">
      <title>{`Clientes · ${business.name}`}</title>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Heading as="h1" size="md">
          Clientes
        </Heading>
        {canEdit && data && !isEmpty && (
          <div className="flex flex-wrap-reverse gap-3 max-sm:w-full">
            {customize}
            <Button onClick={() => setOpen({ view: 'form' })} className="max-sm:w-full">
              Nuevo cliente
            </Button>
          </div>
        )}
      </div>

      {!data && <LoadState failed={isError} message="No pudimos cargar tus clientes." onRetry={refetch} />}

      {isEmpty && (
        <EmptyState
          title="Todavía no hay clientes"
          text={`Con el nombre alcanza para empezar. El resto lo podés completar cuando vengan.${
            customize
              ? ' Si querés guardar otros datos, en Personalizar ficha podés agregar campos personalizados, como alergias, Instagram o cómo te conoció.'
              : ''
          }`}
        >
          {canEdit && <Button onClick={() => setOpen({ view: 'form' })}>Cargar el primero</Button>}
          {customize}
        </EmptyState>
      )}

      {data && !isEmpty && (
        <>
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
              className="min-w-0 flex-[1_1_150px]"
            />
            <Select
              label="Ordenar por"
              options={sortOptions}
              value={filters.sort}
              onChange={(event) => change({ sort: event.target.value as Filters['sort'] })}
              className="min-w-0 flex-[1_1_250px]"
            />
          </div>
          <p role="status" className="-my-2 text-muted">
            {countLabel(data.total, data.query)}
          </p>
          {data.total ? (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,290px),1fr))] gap-4">
              {data.items.map((client) => (
                <li key={client.id}>
                  <ClientCard
                    client={client}
                    onOpen={() => setOpen({ view: 'detail', client })}
                    onEdit={canEdit ? () => setOpen({ view: 'form', client }) : undefined}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <Button
              variant="outline"
              onClick={() => {
                setText('')
                change({ status: 'all' })
              }}
              className="self-start"
            >
              Ver todos
            </Button>
          )}
          <Pagination page={page} pages={pages} onChange={setPage} />
        </>
      )}

      {open?.view === 'detail' && (
        <ClientDetail
          client={open.client}
          onClose={close}
          onEdit={canEdit ? (client) => setOpen({ view: 'form', client }) : undefined}
        />
      )}
      {open?.view === 'form' && <ClientForm client={open.client} onClose={close} />}
      {open?.view === 'fields' && (
        <CustomFieldsModal onClose={close} onEdit={(field) => setOpen({ view: 'field', field })} />
      )}
      {open?.view === 'field' && (
        <CustomFieldForm field={open.field} onClose={close} onBack={() => setOpen({ view: 'fields' })} />
      )}
    </div>
  )
}
