import type { ComponentProps, ReactNode } from 'react'
import { Link } from 'react-router'

const base =
  'inline-flex cursor-pointer items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50'

const variants = {
  primary: 'border border-brand-edge bg-brand text-on-brand not-disabled:hover:bg-brand-hover not-disabled:hover:text-on-brand-hover',
  /** Una opción elegida: no cambia al pasar el mouse, para que se note que ya está marcada. */
  selected: 'border border-brand-edge bg-brand text-on-brand',
  outline: 'border border-current not-disabled:hover:bg-hover not-disabled:hover:text-on-hover',
  subtle: 'border border-divider not-disabled:hover:bg-hover not-disabled:hover:text-on-hover',
  ghost: 'not-disabled:hover:bg-hover not-disabled:hover:text-on-hover',
  /** Para borrar algo sin vuelta atrás. */
  danger: 'border border-danger bg-danger text-white not-disabled:hover:bg-danger/85',
  text: 'underline underline-offset-4 not-disabled:hover:decoration-2',
}

const sizes = {
  sm: 'min-h-11 rounded-xl text-base',
  md: 'min-h-12 rounded-xl text-[17px]',
  lg: 'min-h-14 rounded-[14px] text-lg',
  /** Solo un ícono: lleva `aria-label`. */
  icon: 'size-11 flex-none rounded-xl',
}

const paddings = { sm: 'px-4', md: 'px-5', lg: 'px-7', icon: '' }

type Props = {
  children: ReactNode
  variant?: keyof typeof variants
  size?: keyof typeof sizes
  /** Solo para ubicarlo: ancho y márgenes. */
  className?: string
} & (
  | ({ to?: undefined } & Omit<ComponentProps<'button'>, 'className' | 'children'>)
  | { to: string }
)

/** Con `to` es un link, interno o externo; sin `to`, un botón. */
export function Button({ children, variant = 'primary', size = 'md', className = '', ...props }: Props) {
  const padding = variant === 'text' ? 'px-1' : paddings[size]
  const classes = `${base} ${variants[variant]} ${sizes[size]} ${padding} ${className}`

  if (props.to !== undefined) {
    return (
      <Link to={props.to} className={classes}>
        {children}
      </Link>
    )
  }

  return (
    <button type="button" {...props} className={classes}>
      {children}
    </button>
  )
}
