import { type ReactNode, useEffect, useRef } from 'react'
import { optionId } from '../helpers/options.ts'
import { Icon } from './Icon.tsx'

export type Option<T extends string = string> = {
  value: T
  label: string
  /** A la derecha, como un teléfono. */
  detail?: string
  /** Antes del texto. */
  start?: ReactNode
}

type Props = {
  id: string
  label: string
  options: Option[]
  /** La que está elegida, con la tilde. */
  value?: string
  /** La que se elige con Enter. */
  active: number
  onHover: (index: number) => void
  onPick: (index: number) => void
}

/** Las opciones de `Select` y `Combobox`. El foco queda en el campo, que maneja el teclado. */
export function OptionList({ id, label, options, value, active, onHover, onPick }: Props) {
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [active])

  return (
    <div
      ref={listRef}
      role="listbox"
      id={id}
      aria-label={label}
      className="flex max-h-72 scroll-py-1 flex-col gap-0.5 overflow-y-auto overscroll-contain [scrollbar-width:thin]"
    >
      {options.map((option, i) => (
        <div
          key={option.value}
          role="option"
          id={optionId(id, i)}
          aria-selected={option.value === value}
          onMouseMove={() => i !== active && onHover(i)}
          onClick={() => onPick(i)}
          className={`flex min-h-11 flex-none cursor-pointer items-center gap-2.5 rounded-[10px] px-3 py-1.5 leading-snug ${i === active ? 'bg-hover text-on-hover' : ''} ${option.value === value ? 'font-semibold' : ''}`}
        >
          {option.start}
          <span className="min-w-0 flex-1 wrap-anywhere">{option.label}</span>
          {option.detail && <span className="flex-none text-[15px] opacity-75">{option.detail}</span>}
          {option.value === value && <Icon name="check" className="size-5" />}
        </div>
      ))}
    </div>
  )
}
