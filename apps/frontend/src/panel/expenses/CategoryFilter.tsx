import { Button } from '../../common/components/Button.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { Icon } from '../../common/components/Icon.tsx'
import { formatMoney } from '../../common/helpers/format.ts'
import type { summarize } from './expenseLabels.ts'

type Props = {
  categories: ReturnType<typeof summarize>['byCategory']
  value: string | null
  onChange: (id: string | null) => void
  /** Abre la lista de categorías. */
  onEdit: () => void
}

/** Cuánto suma cada categoría en el mes. Tocar una muestra solo sus gastos. */
export function CategoryFilter({ categories, value, onChange, onEdit }: Props) {
  const highest = categories[0]?.total ?? 0

  return (
    <section>
      <div className="flex items-center justify-between">
        <Heading as="h3" size="sm">
          Por categoría
        </Heading>
        <Button variant="ghost" size="icon" aria-label="Editar las categorías" onClick={onEdit} className="-my-2 -mr-3">
          <Icon name="edit" className="size-5.5" />
        </Button>
      </div>
      <p className="mb-2 text-gray">Pagado y pendiente. Tocá una para filtrar.</p>
      <ul className="-mx-3">
        {categories.map(({ id, name, total }) => (
          <li key={id}>
            <button
              type="button"
              aria-pressed={id === value}
              onClick={() => onChange(id === value ? null : id)}
              className={`w-full cursor-pointer rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-hover hover:text-on-hover ${id === value ? 'bg-soft font-semibold' : ''}`}
            >
              <span className="flex justify-between gap-3">
                <span className="wrap-anywhere">{name}</span>
                <span className="font-semibold tabular-nums">{formatMoney(total)}</span>
              </span>
              <span aria-hidden="true" className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-line">
                <span className="block h-full rounded-full bg-brand-edge" style={{ width: `${(total / highest) * 100}%` }} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
