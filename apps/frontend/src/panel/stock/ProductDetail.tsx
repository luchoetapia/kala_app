import type { MovementView, ProductView } from '@kala_app/shared'
import { useState } from 'react'
import { Alert } from '../../common/components/Alert.tsx'
import { Button } from '../../common/components/Button.tsx'
import { ConfirmModal } from '../../common/components/ConfirmModal.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { formatNumber } from '../../common/helpers/format.ts'
import { FactList } from '../components/FactList.tsx'
import { LoadState } from '../components/LoadState.tsx'
import { CountForm } from './CountForm.tsx'
import { LossForm } from './LossForm.tsx'
import { MovementList } from './MovementList.tsx'
import { MovementsModal } from './MovementsModal.tsx'
import { PurchaseForm } from './PurchaseForm.tsx'
import { costLabel, minLabel, stockLabel, trackingLabel } from './stockLabels.ts'
import { useProduct, useRecentMovements, useSaveProduct } from './useStock.ts'

type Props = {
  product: ProductView
  onClose: () => void
  /** Sin esto la ficha es solo para mirar. */
  onEdit?: (product: ProductView) => void
}

type View = 'detail' | 'loss' | 'count' | 'movements' | 'purchase'

/** Por qué hay que prestarle atención. */
function warning(product: ProductView) {
  if (product.stock < 0 || product.openCount < 0) {
    return 'Se usó más de lo que hay anotado. Puede faltar cargar una compra.'
  }
  return product.isLow && product.isActive ? `Para reponer: te quedan ${stockLabel(product)}.` : null
}

export function ProductDetail({ product: listed, onClose, onEdit }: Props) {
  const { data: product = listed } = useProduct(listed)
  const { name, tracking, stock, openCount, stockMin, lastUnitCost, averageUses, isActive } = product
  const { voidLoss } = useSaveProduct()
  const recent = useRecentMovements(product.id, !!onEdit)
  const [view, setView] = useState<View>('detail')
  const [day, setDay] = useState('')
  const [voiding, setVoiding] = useState<MovementView | null>(null)
  const notice = warning(product)
  const showDetail = () => setView('detail')

  if (voiding) {
    return (
      <ConfirmModal
        title="¿Anular la pérdida?"
        action="Anular pérdida"
        sendingLabel="Anulando…"
        onConfirm={async () => {
          await voidLoss(product, voiding.id)
          setVoiding(null)
        }}
        onClose={onClose}
        onBack={() => setVoiding(null)}
      >
        Lo que se había descontado vuelve al stock. Los dos movimientos quedan anotados.
      </ConfirmModal>
    )
  }
  if (view === 'loss') return <LossForm product={product} onClose={onClose} onDone={showDetail} />
  if (view === 'count') return <CountForm product={product} onClose={onClose} onDone={showDetail} />
  if (view === 'purchase') return <PurchaseForm product={product} onClose={onClose} onDone={showDetail} />
  if (view === 'movements') {
    return <MovementsModal product={product} day={day} onDayChange={setDay} onVoid={setVoiding} onClose={onClose} onBack={showDetail} />
  }

  const facts = [
    ...(tracking === 'container'
      ? [
          ['Nuevos', formatNumber(stock)],
          ['Empezados', formatNumber(openCount)],
        ]
      : [['Quedan', stockLabel(product)]]),
    ...(averageUses === null ? [] : [['Un envase rinde, en promedio', averageUses === 1 ? '1 trabajo' : `unos ${averageUses} trabajos`]]),
    ...(stockMin === null ? [] : [['Avisa cuando quedan', minLabel(product, stockMin)]]),
    ...(lastUnitCost === null ? [] : [['Último costo', costLabel(product, lastUnitCost)]]),
  ]

  return (
    <Modal title={name} brand subtitle={`${trackingLabel(product)}${isActive ? '' : ' · Inactivo'}`} onClose={onClose}>
      <ModalBody>
        {notice && (
          <Alert level="warning" tinted>
            {notice}
          </Alert>
        )}
        {onEdit && (
          <div className="flex flex-wrap gap-2.5">
            <Button variant="subtle" size="sm" onClick={() => setView('loss')}>
              Cargar pérdida
            </Button>
            <Button variant="subtle" size="sm" onClick={() => setView('count')}>
              Corregir stock
            </Button>
          </div>
        )}
        <FactList facts={facts} />
        {onEdit && (
          <section className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-3">
              <Heading as="h3" size="sm">
                Movimientos
              </Heading>
              {recent.data?.hasMore && <span className="text-gray">Los últimos {recent.data.items.length}</span>}
            </div>
            {recent.data ? (
              <div
                tabIndex={0}
                role="region"
                aria-label="Últimos movimientos"
                className="max-h-72 overflow-y-auto overscroll-contain rounded-xl border border-divider px-4 [scrollbar-width:thin]"
              >
                <MovementList movements={recent.data.items} product={product} onVoid={setVoiding} />
              </div>
            ) : (
              <LoadState failed={recent.isError} message="No pudimos cargar los movimientos." onRetry={recent.refetch} />
            )}
            {recent.data?.hasMore && (
              <div>
                <Button
                  variant="subtle"
                  size="sm"
                  onClick={() => {
                    setDay(recent.data.items[0].occurredOn)
                    setView('movements')
                  }}
                >
                  Ver más
                </Button>
              </div>
            )}
          </section>
        )}
      </ModalBody>
      <ModalFooter>
        {onEdit ? (
          <>
            <Button variant="subtle" onClick={() => onEdit(product)}>
              Editar
            </Button>
            {isActive && <Button onClick={() => setView('purchase')}>Cargar compra</Button>}
          </>
        ) : (
          <Button onClick={onClose}>Listo</Button>
        )}
      </ModalFooter>
    </Modal>
  )
}
