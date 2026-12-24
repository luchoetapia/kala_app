import type { ReactNode } from 'react'

const sizes = {
  sm: 'text-[21px] leading-snug tracking-[-0.01em]',
  md: 'text-[clamp(28px,2.9vw,37px)] leading-[1.1] tracking-[-0.025em]',
  page: 'text-[clamp(36px,3.5vw,44px)] leading-[1.05] tracking-[-0.03em]',
  lg: 'text-[clamp(36px,4.7vw,60px)] leading-[1.04] tracking-[-0.03em]',
  xl: 'text-[clamp(46px,6.9vw,88px)] leading-none tracking-[-0.035em]',
}

type Props = {
  children: ReactNode
  /** Nivel en la página; el tamaño se elige aparte. */
  as: 'h1' | 'h2' | 'h3'
  size: keyof typeof sizes
  /** Con el color del negocio. */
  brand?: boolean
  /** Solo para ubicarlo: ancho y márgenes. */
  className?: string
}

export function Heading({ children, as: Tag, size, brand, className = '' }: Props) {
  return <Tag className={`font-semibold text-balance ${sizes[size]} ${brand ? 'text-brand-text' : ''} ${className}`}>{children}</Tag>
}
