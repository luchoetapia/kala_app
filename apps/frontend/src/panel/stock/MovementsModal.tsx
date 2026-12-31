import type { MovementView, ProductView } from '@kala_app/shared'
import { Button } from '../../common/components/Button.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { formatDay } from '../../common/helpers/calendar.ts'
import { DateNav } from '../components/DateNav.tsx'
import { DayLabel } from '../components/DayLabel.tsx'
import { LoadState } from '../components/LoadState.tsx'
import { useToday } from '../useNow.ts'
import { MovementList } from './MovementList.tsx'
import { useDayMovements } from './useStock.ts'

type Props = {
  product: ProductView
  day: string
  onDayChange: (day: string) => void
  onVoid: (loss: MovementView) => void
  onClose: () => void
  /** A la ficha del insumo. */
  onBack: () => void
}

/** Todos los movimientos de un día. */
export function MovementsModal({ product, day, onDayChange, onVoid, onClose, onBack }: Props) {
  const today = useToday()
  const { data, isError, refetch } = useDayMovements(product.id, day)
  const previous = data?.previousDate

  return (
    <Modal title="Movimientos" subtitle={product.name} onClose={onClose}>
      <ModalBody>
        <DateNav day={day} today={today} max={today} isNow={day === today} icon="calendar" onChange={onDayChange}>
          <DayLabel day={day} />
        </DateNav>
        {/* Alto fijo, para que la ventana no salte al cambiar de día. */}
        <div className="min-h-70">
          {!data && <LoadState failed={isError} message="No pudimos cargar los movimientos." onRetry={refetch} />}
          {!!data?.items.length && <MovementList movements={data.items} product={product} hideDay onVoid={onVoid} />}
          {data?.items.length === 0 && (
            <div className="flex flex-col items-start gap-4">
              <p className="text-[17px]">No hubo movimientos el {formatDay(day, 'yearless')}.</p>
              {previous && (
                <Button variant="subtle" size="sm" onClick={() => onDayChange(previous)}>
                  Ver el anterior, del {formatDay(previous, 'yearless')}
                </Button>
              )}
            </div>
          )}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button onClick={onBack}>Volver al insumo</Button>
      </ModalFooter>
    </Modal>
  )
}
