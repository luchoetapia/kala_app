import type { ReactNode } from 'react'

const surfaces = {
  white: 'surface-white',
  outline: 'surface-white border border-line',
  mist: 'surface-mist',
  ink: 'surface-ink',
}

const paddings = {
  none: 'overflow-hidden',
  md: 'p-6 sm:p-7',
}

type Props = {
  children: ReactNode
  surface?: keyof typeof surfaces
  /** `none` es para contenido que llega hasta el borde. */
  padding?: keyof typeof paddings
  /** Marca el borde al pasar el mouse, para una tarjeta que se puede tocar. */
  interactive?: boolean
  /** Solo para ubicarla y ordenar lo de adentro. */
  className?: string
}

export function Card({ children, surface = 'white', padding = 'md', interactive, className = '' }: Props) {
  const hover = interactive ? 'transition hover:border-hover hover:ring-2 hover:ring-hover motion-reduce:transition-none' : ''
  return <div className={`rounded-[20px] ${surfaces[surface]} ${paddings[padding]} ${hover} ${className}`}>{children}</div>
}
