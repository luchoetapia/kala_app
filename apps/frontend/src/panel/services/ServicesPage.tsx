import type { ServiceSort } from '@kala_app/shared'
import { useState } from 'react'
import { Button } from '../../common/components/Button.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { Icon } from '../../common/components/Icon.tsx'
import { Input } from '../../common/components/Input.tsx'
import { Pagination } from '../../common/components/Pagination.tsx'
import { Select } from '../../common/components/Select.tsx'
import { useDebounced } from '../../common/helpers/useDebounced.ts'
import { usePanel } from '../usePanel.ts'
import { ServiceCard } from './ServiceCard.tsx'
import { ServiceDetail } from './ServiceDetail.tsx'
import { ServiceForm } from './ServiceForm.tsx'
import { type Service, useServices } from './useServices.ts'

// Completa las filas con 2, 3 o 4 tarjetas.
const PAGE_SIZE = 12

const sortOptions: { value: ServiceSort; label: string }[] = [
  { value: 'name', label: 'Nombre, de la A a la Z' },
  { value: '-name', label: 'Nombre, de la Z a la A' },
  { value: 'price', label: 'Precio, de menor a mayor' },
  { value: '-price', label: 'Precio, de mayor a menor' },
]

function countLabel(total: number, search: string) {
  if (!search) return total === 1 ? '1 servicio' : `${total} servicios`
  if (!total) return `No encontramos servicios con “${search}”.`
  return `${total === 1 ? '1 resultado' : `${total} resultados`} para “${search}”`
}

type Open = { view: 'detail'; service: Service } | { view: 'form'; service?: Service }

export function ServicesPage() {
  const { business } = usePanel()
  const isOwner = business.role === 'owner'
  const [text, setText] = useState('')
  const [sort, setSort] = useState<ServiceSort>('name')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState<Open | null>(null)
  const search = useDebounced(text.trim())
  const { data, isError, isPlaceholderData, refetch } = useServices({ page, pageSize: PAGE_SIZE, search, sort })

  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE))
  // Al editar, un servicio puede dejar de coincidir con la búsqueda y vaciar la última página.
  if (data && !isPlaceholderData && page > pages) setPage(pages)

  const isEmpty = data?.total === 0 && !data.search
  const close = () => setOpen(null)

  return (
    <div className="flex max-w-[1200px] flex-col gap-7">
      <title>{`Servicios · ${business.name}`}</title>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Heading as="h1" size="md">
          Servicios
        </Heading>
        {isOwner && data && !isEmpty && (
          <Button onClick={() => setOpen({ view: 'form' })} className="max-sm:w-full">
            Nuevo servicio
          </Button>
        )}
      </div>

      {!data &&
        (isError ? (
          <div className="flex flex-col items-start gap-4">
            <p className="text-lg">No pudimos cargar tus servicios.</p>
            <Button variant="outline" onClick={() => refetch()}>
              Reintentar
            </Button>
          </div>
        ) : (
          <p className="text-lg text-muted">Cargando…</p>
        ))}

      {isEmpty && (
        <div className="flex max-w-[520px] flex-col items-start gap-5 py-4">
          <div className="flex flex-col gap-2">
            <Heading as="h2" size="sm">
              Todavía no {isOwner ? 'cargaste' : 'hay'} servicios
            </Heading>
            {isOwner && (
              <p className="text-lg text-muted">
                Cargá el primero con su duración y su precio. Después lo vas a elegir al agendar un turno.
              </p>
            )}
          </div>
          {isOwner && <Button onClick={() => setOpen({ view: 'form' })}>Cargar el primer servicio</Button>}
        </div>
      )}

      {data && !isEmpty && (
        <>
          <div className="flex flex-wrap gap-4">
            <Input
              label="Buscar"
              type="search"
              start={<Icon name="search" className="size-5.5" />}
              placeholder="Nombre o descripción"
              autoComplete="off"
              maxLength={100}
              value={text}
              onChange={(event) => {
                setText(event.target.value)
                setPage(1)
              }}
              className="min-w-0 flex-[999_1_280px]"
            />
            <Select
              label="Ordenar por"
              options={sortOptions}
              value={sort}
              onChange={(event) => {
                setSort(event.target.value as ServiceSort)
                setPage(1)
              }}
              className="min-w-0 flex-[1_1_280px]"
            />
          </div>
          <p role="status" className="-my-2 wrap-anywhere text-muted">
            {countLabel(data.total, data.search)}
          </p>
          {data.total ? (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,270px),1fr))] gap-4">
              {data.items.map((service) => (
                <li key={service.id}>
                  <ServiceCard
                    service={service}
                    onOpen={() => setOpen({ view: 'detail', service })}
                    onEdit={isOwner ? () => setOpen({ view: 'form', service }) : undefined}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex flex-col items-start gap-4">
              <p className="text-lg">Probá con otra palabra o revisá cómo está escrita.</p>
              <Button variant="outline" onClick={() => setText('')}>
                Borrar la búsqueda
              </Button>
            </div>
          )}
          <Pagination page={page} pages={pages} onChange={setPage} />
        </>
      )}

      {open?.view === 'detail' && (
        <ServiceDetail
          service={open.service}
          onClose={close}
          onEdit={isOwner ? (service) => setOpen({ view: 'form', service }) : undefined}
        />
      )}
      {open?.view === 'form' && <ServiceForm service={open.service} onClose={close} />}
    </div>
  )
}
