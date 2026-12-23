import type { CSSProperties, ReactNode } from 'react'

const surfaces = {
  white: 'surface-white',
  mist: 'surface-mist',
  ink: 'surface-ink',
  business: 'surface-business transition-colors duration-300 motion-reduce:transition-none',
}

const spacings = {
  none: '',
  sm: 'py-14 lg:py-24',
  md: 'py-18 lg:py-30',
}

type Props = {
  children: ReactNode
  id?: string
  as?: 'section' | 'header' | 'footer'
  surface?: keyof typeof surfaces
  spacing?: keyof typeof spacings
  style?: CSSProperties
}

/** Franja de ancho completo con el contenido centrado. */
export function Section({ children, id, as: Tag = 'section', surface = 'white', spacing = 'md', style }: Props) {
  return (
    <Tag id={id} style={style} className={`px-5 sm:px-10 lg:px-18 ${surfaces[surface]} ${spacings[spacing]}`}>
      <div className="mx-auto max-w-[1136px]">{children}</div>
    </Tag>
  )
}
