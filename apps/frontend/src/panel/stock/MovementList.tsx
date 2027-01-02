import type { MovementView, ProductView } from '@kala_app/shared'
import { Button } from '../../common/components/Button.tsx'
import { formatDay } from '../../common/helpers/calendar.ts'
import { movementLine } from './stockLabels.ts'

type Props = {
  movements: MovementView[]
  product: ProductView
  /** Si ya se sabe de qué día son. */
  hideDay?: boolean
  onVoid: (loss: MovementView) => void
}

export function MovementList({ movements, product, hideDay, onVoid }: Props) {
  return (
    <ul>
      {movements.map((movement) => {
        const { id, occurredOn, supplier, client, note, canVoid } = movement
        const { title, change } = movementLine(movement, product)
        const detail = [!hideDay && formatDay(occurredOn, 'yearless'), supplier, client, note].filter(Boolean).join(', ')
        return (
          <li key={id} className="flex items-center gap-3 border-t border-divider py-2.5 first:border-t-0">
            <div className="min-w-0 flex-1 wrap-anywhere">
              <p className="font-semibold">{title}</p>
              {detail && <p className="text-[15px] text-gray">{detail}</p>}
            </div>
            <p className="max-w-[45%] text-right tabular-nums">{change}</p>
            {canVoid && (
              <Button variant="subtle" size="sm" aria-label={`Anular ${title}`} onClick={() => onVoid(movement)}>
                Anular
              </Button>
            )}
          </li>
        )
      })}
    </ul>
  )
}
