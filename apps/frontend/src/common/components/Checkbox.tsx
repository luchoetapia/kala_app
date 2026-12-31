import type { ComponentProps, ReactNode } from 'react'

type Props = {
  children: ReactNode
  description?: string
  /** Con fondo, para una opción que hay que destacar. */
  boxed?: boolean
  /** Como interruptor, a la derecha: para algo que muestra más campos. */
  toggle?: boolean
  /** Para elegir una sola entre las del mismo `name`. */
  radio?: boolean
} & Omit<ComponentProps<'input'>, 'type' | 'className' | 'children'>

export function Checkbox({ children, description, boxed, toggle, radio, ...props }: Props) {
  return (
    <label
      className={`flex cursor-pointer items-center gap-3.5 ${boxed ? 'surface-mist rounded-[14px] p-4.5' : 'min-h-11'} ${toggle ? 'flex-row-reverse justify-between' : ''}`}
    >
      <input
        {...props}
        type={radio ? 'radio' : 'checkbox'}
        role={toggle ? 'switch' : undefined}
        className={
          toggle
            ? 'h-7.5 w-13 flex-none cursor-pointer appearance-none rounded-full bg-gray p-[3px] transition-colors before:block before:size-6 before:rounded-full before:bg-white before:transition-transform checked:bg-brand-edge checked:before:translate-x-5.5 motion-reduce:transition-none motion-reduce:before:transition-none'
            : 'size-6 flex-none accent-brand-edge'
        }
      />
      <span className="flex flex-col gap-0.5">
        <span className={boxed || toggle ? 'text-[17px] font-semibold' : ''}>{children}</span>
        {description && <span className="text-muted">{description}</span>}
      </span>
    </label>
  )
}
