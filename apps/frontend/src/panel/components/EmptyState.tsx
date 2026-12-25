import type { ReactNode } from 'react'
import { Heading } from '../../common/components/Heading.tsx'

type Props = {
  title: string
  text?: string
  /** Los botones para empezar. */
  children?: ReactNode
}

/** Una sección que todavía no tiene nada cargado. */
export function EmptyState({ title, text, children }: Props) {
  return (
    <div className="flex max-w-[540px] flex-col items-start gap-5 py-4">
      <div className="flex flex-col gap-2">
        <Heading as="h2" size="sm">
          {title}
        </Heading>
        {text && <p className="text-lg text-muted">{text}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-3">{children}</div>}
    </div>
  )
}
