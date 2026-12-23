import type { ReactNode } from 'react'

const directions = {
  sent: 'ml-auto rounded-br-md bg-brand text-on-brand',
  received: 'rounded-bl-md bg-soft',
}

const sizes = {
  md: 'rounded-[20px] px-[18px] py-3 text-[17px]',
  lg: 'rounded-3xl px-6 py-[18px] text-[21px]',
}

type Props = {
  children: ReactNode
  /** Desde quien usa Cala: `sent` lo manda el negocio, `received` le llega. */
  direction: keyof typeof directions
  size?: keyof typeof sizes
  /** Solo para ubicarla: ancho y márgenes. */
  className?: string
}

export function ChatBubble({ children, direction, size = 'md', className = '' }: Props) {
  return (
    <div className={`w-fit max-w-[380px] leading-snug ${sizes[size]} ${directions[direction]} ${className}`}>
      {children}
    </div>
  )
}
