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
  /** Solo para ubicarla y ordenar lo de adentro. */
  className?: string
}

export function Card({ children, surface = 'white', padding = 'md', className = '' }: Props) {
  return <div className={`rounded-[20px] ${surfaces[surface]} ${paddings[padding]} ${className}`}>{children}</div>
}
