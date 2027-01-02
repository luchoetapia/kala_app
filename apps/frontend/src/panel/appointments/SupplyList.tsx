import type { SupplyView } from '@kala_app/shared'
import { supplyLabel } from '../stock/stockLabels.ts'

/** Los insumos que se usaron en un trabajo. */
export function SupplyList({ supplies }: { supplies: SupplyView[] }) {
  return (
    <section>
      <p className="mb-1.5 font-semibold">Insumos usados</p>
      <ul className="surface-mist rounded-[14px] px-4">
        {supplies.map((supply) => (
          <li key={supply.id} className="flex flex-wrap justify-between gap-x-4 border-t border-divider py-2.5 first:border-t-0">
            <span className="wrap-anywhere">{supply.product.name}</span>
            <span className="text-muted tabular-nums">{supplyLabel(supply)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
