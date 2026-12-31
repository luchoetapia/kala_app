import { Input } from '../../common/components/Input.tsx'
import { Select } from '../../common/components/Select.tsx'
import { priceText } from '../appointments/rows.ts'
import { useExpenseCategories } from './useExpenses.ts'

type Props = {
  saved?: { description: string; amount: number; category: { id: string; name: string } }
  categoryId: string
  onCategoryChange: (id: string) => void
  isEstimated?: boolean
  error: (field: string) => string | undefined
}

/** Lo que comparten un gasto y un gasto fijo: detalle, categoría y monto. */
export function ExpenseFields({ saved, categoryId, onCategoryChange, isEstimated, error }: Props) {
  const { data: categories } = useExpenseCategories()
  const options = (categories ?? []).filter(({ isActive }) => isActive).map(({ id, name }) => ({ value: id, label: name }))
  // La que ya tenía se conserva aunque después se haya desactivado.
  if (saved && !options.some(({ value }) => value === saved.category.id)) {
    options.unshift({ value: saved.category.id, label: saved.category.name })
  }

  return (
    <>
      <Input
        label="Detalle"
        name="description"
        defaultValue={saved?.description}
        placeholder="Alquiler, luz, arreglo del secador"
        maxLength={120}
        autoComplete="off"
        error={error('description')}
      />
      <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
        <Select label="Categoría" options={options} value={categoryId} onChange={onCategoryChange} error={error('categoryId')} />
        <Input
          label={isEstimated ? 'Monto estimado' : 'Monto'}
          name="amount"
          start="$"
          defaultValue={priceText(saved?.amount ?? null)}
          inputMode="decimal"
          autoComplete="off"
          error={error('amount')}
        />
      </div>
    </>
  )
}
