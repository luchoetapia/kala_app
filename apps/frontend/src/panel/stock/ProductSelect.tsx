import type { ProductView } from '@kala_app/shared'
import { useState } from 'react'
import { Select } from '../../common/components/Select.tsx'
import { useDebounced } from '../../common/helpers/useDebounced.ts'
import { stockLabel } from './stockLabels.ts'
import { useProducts } from './useStock.ts'

const NEW = 'new'

type Props = {
  label?: string
  placeholder?: string
  /** Sin la etiqueta a la vista. */
  compact?: boolean
  value: ProductView | null
  onChange: (product: ProductView) => void
  /** Suma la opción de crear uno, con lo que se estaba buscando. */
  onCreate?: (name: string) => void
  error?: string
}

/** Un insumo activo. Se busca en la API, porque puede haber muchos. */
export function ProductSelect({ label = 'Insumo', placeholder = 'Elegí un insumo', compact, value, onChange, onCreate, error }: Props) {
  const [text, setText] = useState('')
  const search = useDebounced(text.trim())
  const { data, isFetching } = useProducts({ page: 1, pageSize: 50, search, status: 'active' })
  const found = data?.items ?? []
  // El elegido puede no estar entre los que trajo la búsqueda.
  const products = value && !found.some(({ id }) => id === value.id) ? [value, ...found] : found

  return (
    <Select
      label={label}
      placeholder={placeholder}
      compact={compact}
      searchable
      onSearch={setText}
      searching={isFetching || text.trim() !== search}
      options={[
        ...products.map((product) => ({ value: product.id, label: product.name, detail: stockLabel(product) })),
        ...(onCreate ? [{ value: NEW, label: text.trim() ? `Crear “${text.trim()}”` : 'Crear un insumo nuevo' }] : []),
      ]}
      value={value?.id ?? ''}
      onChange={(id) => (id === NEW ? onCreate!(text.trim()) : onChange(products.find((product) => product.id === id)!))}
      error={error}
    />
  )
}
