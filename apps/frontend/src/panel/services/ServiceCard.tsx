import { Badge } from '../../common/components/Badge.tsx'
import { formatDuration } from '../../common/helpers/format.ts'
import { ItemCard } from '../components/ItemCard.tsx'
import { priceLabel } from './priceLabel.ts'
import type { Service } from './useServices.ts'

type Props = {
  service: Service
  onOpen: () => void
  /** Sin esto no se muestra el lápiz. */
  onEdit?: () => void
}

export function ServiceCard({ service, onOpen, onEdit }: Props) {
  const { name, description, category, durationMinutes, price, isActive } = service

  return (
    <ItemCard
      name={name}
      subtitle={
        <>
          {category ?? 'Sin categoría'}
          {!isActive && <Badge>Inactivo</Badge>}
        </>
      }
      onOpen={onOpen}
      onEdit={onEdit}
      className="min-h-52 gap-2.5"
    >
      {description && <p className="line-clamp-2 leading-snug wrap-anywhere text-muted">{description}</p>}
      <div className="mt-auto flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 pt-1.5 tabular-nums">
        <span className="text-muted">{formatDuration(durationMinutes)}</span>
        <strong className="text-xl font-semibold">{priceLabel(price)}</strong>
      </div>
    </ItemCard>
  )
}
