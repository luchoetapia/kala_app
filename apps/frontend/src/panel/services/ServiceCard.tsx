import { Button } from '../../common/components/Button.tsx'
import { Card } from '../../common/components/Card.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { Icon } from '../../common/components/Icon.tsx'
import { formatDuration } from '../../common/helpers/format.ts'
import { priceLabel } from './priceLabel.ts'
import type { Service } from './useServices.ts'

type Props = {
  service: Service
  onOpen: () => void
  /** Sin esto no se muestra el lápiz. */
  onEdit?: () => void
}

/** Toda la tarjeta abre la ficha: el botón del nombre la cubre entera. */
export function ServiceCard({ service, onOpen, onEdit }: Props) {
  const { name, description, category, durationMinutes, price, isActive } = service

  return (
    <Card surface="outline" interactive className="relative flex h-full min-h-52 flex-col gap-2.5">
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <Heading as="h2" size="sm" brand className="wrap-anywhere">
            <button
              type="button"
              onClick={onOpen}
              className="cursor-pointer text-left after:absolute after:inset-0 after:rounded-[20px] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-brand-edge"
            >
              {name}
            </button>
          </Heading>
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[15px] text-gray">
            {category ?? 'Sin categoría'}
            {!isActive && (
              <span className="rounded-[7px] border border-gray px-2 text-sm font-semibold text-graphite">Inactivo</span>
            )}
          </p>
        </div>
        {onEdit && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Editar ${name}`}
            onClick={onEdit}
            className="relative z-1 -mt-2 -mr-3"
          >
            <Icon name="edit" className="size-5.5" />
          </Button>
        )}
      </div>
      {description && <p className="line-clamp-2 leading-snug wrap-anywhere text-muted">{description}</p>}
      <div className="mt-auto flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 pt-1.5 tabular-nums">
        <span className="text-muted">{formatDuration(durationMinutes)}</span>
        <strong className="text-xl font-semibold">{priceLabel(price)}</strong>
      </div>
    </Card>
  )
}
