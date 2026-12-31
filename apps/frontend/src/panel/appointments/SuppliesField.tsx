import { stockAfter, type SupplyView } from '@kala_app/shared'
import { Button } from '../../common/components/Button.tsx'
import { Checkbox } from '../../common/components/Checkbox.tsx'
import { Choices } from '../../common/components/Choices.tsx'
import { Icon } from '../../common/components/Icon.tsx'
import { Input } from '../../common/components/Input.tsx'
import { ProductSelect } from '../stock/ProductSelect.tsx'
import { stockLabel } from '../stock/stockLabels.ts'
import { canAddNew, isMissingQuantity, startSupply, type SupplyDraft, toSupply } from './supplies.ts'

const CONTAINERS: { value: 'open' | 'new'; label: string }[] = [
  { value: 'open', label: 'Uno empezado' },
  { value: 'new', label: 'Uno nuevo' },
]

type Props = {
  supplies: SupplyDraft[]
  onChange: (supplies: SupplyDraft[]) => void
  /** Los de todos los trabajos del turno, para saber cuánto va a quedar. */
  all: SupplyDraft[]
  /** Los que ya estaban guardados: su stock ya se descontó. */
  saved: SupplyView[]
  showErrors: boolean
}

/** Los insumos usados en un trabajo. */
export function SuppliesField({ supplies, onChange, all, saved, showErrors }: Props) {
  // Sin lo que todavía no tiene cantidad.
  const next = all.filter((supply) => !isMissingQuantity(supply)).map(toSupply)
  const edit = (supply: SupplyDraft, change: Partial<SupplyDraft>) =>
    onChange(supplies.map((other) => (other.key === supply.key ? { ...supply, ...change } : other)))

  return (
    <section aria-label="Insumos usados" className="flex flex-col gap-2.5">
      <p className="font-semibold">¿Qué insumos usaste?</p>
      {supplies.length > 0 && (
        <ul className="flex flex-col gap-2.5">
          {supplies.map((supply) => {
            const { key, product, used, isFinished, quantity } = supply
            const after = stockAfter(product, saved, next)
            const isShort = after.stock < 0 || after.openCount < 0
            return (
              <li key={key} className="flex flex-col gap-3 rounded-[14px] border border-divider p-4">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1 wrap-anywhere">
                    <p className="text-[17px] font-semibold">{product.name}</p>
                    <p className={isShort ? 'text-warning' : 'text-gray'}>
                      {isShort
                        ? 'No alcanza lo que hay anotado. Podés seguir y corregir el stock después.'
                        : `Van a quedar ${stockLabel({ ...product, ...after })}.`}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Sacar ${product.name}`}
                    onClick={() => onChange(supplies.filter((other) => other.key !== key))}
                    className="-mt-2 -mr-2"
                  >
                    <Icon name="trash" className="size-5.5" />
                  </Button>
                </div>
                {used ? (
                  <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
                    <Choices
                      label={`Qué envase de ${product.name} usaste`}
                      hideLabel
                      options={CONTAINERS}
                      value={used}
                      onChange={(next) => edit(supply, { used: next })}
                    />
                    <Checkbox checked={isFinished} onChange={(event) => edit(supply, { isFinished: event.target.checked })}>
                      Se terminó
                    </Checkbox>
                  </div>
                ) : (
                  <Input
                    label={`¿Cuánto usaste? (${product.unit})`}
                    value={quantity}
                    onChange={(event) => edit(supply, { quantity: event.target.value })}
                    placeholder="0"
                    inputMode="decimal"
                    autoComplete="off"
                    error={showErrors && isMissingQuantity(supply) ? 'Poné cuánto usaste, como 60, o sacalo de la lista.' : undefined}
                    className="sm:max-w-70"
                  />
                )}
                {canAddNew(supply, supplies) && (
                  <div>
                    <Button
                      variant="subtle"
                      size="sm"
                      onClick={() => onChange(supplies.flatMap((other) => (other.key === key ? [other, startSupply(product, true)] : other)))}
                    >
                      Agregar uno nuevo
                    </Button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <ProductSelect
        compact
        label="Agregar un insumo"
        placeholder="Agregar un insumo"
        value={null}
        onChange={(product) => onChange([...supplies, startSupply(product)])}
      />
    </section>
  )
}
