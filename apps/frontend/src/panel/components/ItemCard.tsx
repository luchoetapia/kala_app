import type { ReactNode } from 'react'
import { Button } from '../../common/components/Button.tsx'
import { Card } from '../../common/components/Card.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { Icon } from '../../common/components/Icon.tsx'

type Props = {
  name: string
  /** Antes del nombre, como un avatar. */
  start?: ReactNode
  subtitle: ReactNode
  onOpen: () => void
  /** Sin esto no se muestra el lápiz. */
  onEdit?: () => void
  children?: ReactNode
  /** Solo para ordenar lo de adentro. */
  className?: string
}

/** Toda la tarjeta abre la ficha: el botón del nombre la cubre entera. */
export function ItemCard({ name, start, subtitle, onOpen, onEdit, children, className = '' }: Props) {
  return (
    <Card surface="outline" interactive className={`relative flex h-full flex-col ${className}`}>
      <div className="flex items-start gap-2">
        {start}
        <div className={`flex min-w-0 flex-1 flex-col gap-0.5 ${start ? 'pl-1.5' : ''}`}>
          <Heading as="h2" size="sm" brand className="wrap-anywhere">
            <button
              type="button"
              onClick={onOpen}
              className="cursor-pointer text-left after:absolute after:inset-0 after:rounded-[20px] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-brand-edge"
            >
              {name}
            </button>
          </Heading>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[15px] text-gray">{subtitle}</div>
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
      {children}
    </Card>
  )
}
