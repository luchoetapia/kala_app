import { Button } from './Button.tsx'
import { Icon, type IconName } from './Icon.tsx'

type Props = { page: number; pages: number; onChange: (page: number) => void }

/** Con una sola página no se muestra. */
export function Pagination({ page, pages, onChange }: Props) {
  if (pages <= 1) return null

  const arrow = (icon: IconName, label: string, target: number, disabled: boolean) => (
    <Button variant="subtle" size="icon" aria-label={label} title={label} disabled={disabled} onClick={() => onChange(target)}>
      <Icon name={icon} />
    </Button>
  )

  return (
    <nav aria-label="Páginas" className="flex flex-wrap items-center justify-center gap-2">
      {arrow('chevronsLeft', 'Primera página', 1, page === 1)}
      {arrow('chevronLeft', 'Página anterior', page - 1, page === 1)}
      <span aria-live="polite" className="px-2 tabular-nums">
        Página {page} de {pages}
      </span>
      {arrow('chevronRight', 'Página siguiente', page + 1, page === pages)}
      {arrow('chevronsRight', 'Última página', pages, page === pages)}
    </nav>
  )
}
