import type { ProductView } from '@kala_app/shared'
import { Button } from '../../common/components/Button.tsx'
import { Icon } from '../../common/components/Icon.tsx'
import { stockLabel, trackingLabel } from './stockLabels.ts'

type Props = {
  products: ProductView[]
  onOpen: (product: ProductView) => void
  /** Sin esto no se muestra el botón. */
  onBuy?: (product: ProductView) => void
}

export function ProductList({ products, onOpen, onBuy }: Props) {
  return (
    <ul className="border-b border-divider">
      {products.map((product) => (
        <li key={product.id} className="relative flex min-h-19 items-center gap-3 border-t border-divider py-3 sm:gap-5">
          <div className="min-w-0 flex-1">
            {/* Toda la fila abre la ficha. */}
            <button
              type="button"
              onClick={() => onOpen(product)}
              className="cursor-pointer text-left text-[17px] font-semibold wrap-anywhere after:absolute after:inset-0 hover:underline hover:underline-offset-4 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-brand-edge"
            >
              {product.name}
            </button>
            <p className="text-gray max-sm:hidden">{trackingLabel(product)}</p>
          </div>
          <div className="max-w-[38%] text-right tabular-nums sm:w-56">
            <p className={`text-[17px] font-semibold ${product.stock < 0 ? 'text-danger' : ''}`}>{stockLabel(product)}</p>
            {product.isLow && product.isActive && <p className="text-warning">Para reponer</p>}
          </div>
          {onBuy && product.isActive && (
            <Button
              variant="subtle"
              size="sm"
              aria-label={`Comprar ${product.name}`}
              onClick={() => onBuy(product)}
              className="relative z-1"
            >
              Comprar
            </Button>
          )}
          <Icon name="chevronRight" className="size-5.5 flex-none text-gray max-sm:hidden" />
        </li>
      ))}
    </ul>
  )
}
