import type { ComponentProps, ReactNode } from 'react'

type Props = {
  children: ReactNode
  description?: string
  /** Con fondo, para una opción que hay que destacar. */
  boxed?: boolean
} & Omit<ComponentProps<'input'>, 'type' | 'className' | 'children'>

export function Checkbox({ children, description, boxed, ...props }: Props) {
  return (
    <label
      className={`flex cursor-pointer items-center gap-3.5 ${boxed ? 'surface-mist rounded-[14px] p-4.5' : 'min-h-11'}`}
    >
      <input {...props} type="checkbox" className="size-6 flex-none accent-brand-edge" />
      <span className="flex flex-col gap-0.5">
        <span className={boxed ? 'text-[17px] font-semibold' : ''}>{children}</span>
        {description && <span className="text-muted">{description}</span>}
      </span>
    </label>
  )
}
