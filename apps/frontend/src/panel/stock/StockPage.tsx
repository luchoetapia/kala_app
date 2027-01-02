import type { ProductStatus, ProductView } from '@kala_app/shared'
import { useState } from 'react'
import { Button } from '../../common/components/Button.tsx'
import { Choices } from '../../common/components/Choices.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { Icon } from '../../common/components/Icon.tsx'
import { Input } from '../../common/components/Input.tsx'
import { Pagination } from '../../common/components/Pagination.tsx'
import { useDebounced } from '../../common/helpers/useDebounced.ts'
import { EmptyState } from '../components/EmptyState.tsx'
import { LoadState } from '../components/LoadState.tsx'
import { usePanel } from '../usePanel.ts'
import { LossForm } from './LossForm.tsx'
import { ProductDetail } from './ProductDetail.tsx'
import { ProductForm } from './ProductForm.tsx'
import { ProductList } from './ProductList.tsx'
import { PurchaseForm } from './PurchaseForm.tsx'
import { useProducts } from './useStock.ts'

const PAGE_SIZE = 20

const FILTERS: { value: ProductStatus; label: string }[] = [
  { value: 'active', label: 'Todos' },
  { value: 'low', label: 'Para reponer' },
  { value: 'inactive', label: 'Inactivos' },
]

const NOTHING: Record<ProductStatus, string> = {
  active: 'No tenés insumos activos.',
  low: 'No hay nada para reponer.',
  inactive: 'No hay insumos inactivos.',
}

type Open = { view: 'detail'; product: ProductView } | { view: 'form'; product?: ProductView } | { view: 'loss' } | { view: 'purchase'; product?: ProductView }

export function StockPage() {
  const { business } = usePanel()
  const isOwner = business.role === 'owner'
  const [text, setText] = useState('')
  const [status, setStatus] = useState<ProductStatus>('active')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState<Open | null>(null)
  const search = useDebounced(text.trim())
  const { data, isError, isPlaceholderData, refetch } = useProducts({ page, pageSize: PAGE_SIZE, search, status })
  // Con todos desactivados tampoco hay activos, pero hay que poder llegar a ellos.
  const inactive = useProducts({ page: 1, pageSize: 1, search: '', status: 'inactive' })

  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE))
  // Un insumo puede dejar de coincidir con el filtro y vaciar la última página.
  if (data && !isPlaceholderData && page > pages) setPage(pages)

  const isEmpty = data?.total === 0 && !data.search && data.status === 'active' && inactive.data?.total === 0
  const close = () => setOpen(null)

  return (
    <div className="flex flex-col gap-7">
      <title>{`Stock · ${business.name}`}</title>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Heading as="h1" size="md">
          Stock de insumos
        </Heading>
        {isOwner && data && !isEmpty && (
          <div className="flex flex-wrap gap-3 max-sm:w-full">
            <Button variant="subtle" onClick={() => setOpen({ view: 'form' })} className="max-sm:flex-1">
              Nuevo insumo
            </Button>
            <Button variant="subtle" onClick={() => setOpen({ view: 'loss' })} className="max-sm:flex-1">
              Cargar pérdida
            </Button>
            <Button onClick={() => setOpen({ view: 'purchase' })} className="max-sm:w-full">
              Cargar compra
            </Button>
          </div>
        )}
      </div>

      {!data && <LoadState failed={isError} message="No pudimos cargar tus insumos." onRetry={refetch} />}

      {isEmpty && (
        <EmptyState
          title={`Todavía no ${isOwner ? 'cargaste' : 'hay'} insumos`}
          text={isOwner ? 'Empezá por los que más se te terminan. Después, al completar un turno, anotás cuáles usaste y el stock se actualiza.' : undefined}
        >
          {isOwner && <Button onClick={() => setOpen({ view: 'form' })}>Cargar el primer insumo</Button>}
        </EmptyState>
      )}

      {data && !isEmpty && (
        <>
          <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
            <Input
              label="Buscar"
              type="search"
              start={<Icon name="search" className="size-5.5" />}
              placeholder="Buscar un insumo"
              autoComplete="off"
              maxLength={100}
              value={text}
              onChange={(event) => {
                setText(event.target.value)
                setPage(1)
              }}
              className="min-w-0 flex-[1_1_260px]"
            />
            <Choices
              label="Cuáles se muestran"
              hideLabel
              options={FILTERS.filter(({ value }) => isOwner || value !== 'inactive')}
              value={status}
              onChange={(next) => {
                setStatus(next)
                setPage(1)
              }}
            />
          </div>
          {data.total ? (
            <div aria-busy={isPlaceholderData}>
              <ProductList
                products={data.items}
                onOpen={(product) => setOpen({ view: 'detail', product })}
                onBuy={isOwner ? (product) => setOpen({ view: 'purchase', product }) : undefined}
              />
            </div>
          ) : (
            <p role="status" className="text-lg wrap-anywhere text-muted">
              {data.search ? `No encontramos insumos con “${data.search}”. Probá con otra palabra o elegí otro filtro.` : NOTHING[data.status]}
            </p>
          )}
          <Pagination page={page} pages={pages} onChange={setPage} />
        </>
      )}

      {open?.view === 'detail' && (
        <ProductDetail
          product={open.product}
          onClose={close}
          onEdit={isOwner ? (product) => setOpen({ view: 'form', product }) : undefined}
        />
      )}
      {open?.view === 'form' && <ProductForm product={open.product} onClose={close} onSaved={close} />}
      {open?.view === 'loss' && <LossForm onClose={close} onDone={close} />}
      {open?.view === 'purchase' && <PurchaseForm product={open.product} onClose={close} onDone={close} />}
    </div>
  )
}
