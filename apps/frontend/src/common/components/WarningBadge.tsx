import { type KeyboardEvent, useId, useState } from 'react'
import { Icon } from './Icon.tsx'

type Props = {
  /** Lo que explica el aviso. */
  children: string
  /** Solo para ubicarlo: va sobre la esquina de otra cosa. */
  className?: string
}

/** Un círculo de aviso que se explica al pasar el mouse, al enfocarlo o al tocarlo. */
export function WarningBadge({ children, className = '' }: Props) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const show = () => setOpen(true)
  const hide = () => setOpen(false)

  return (
    <span className={`absolute ${className}`}>
      <button
        type="button"
        aria-label="Aviso"
        aria-describedby={id}
        onClick={show}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        onKeyDown={({ key }: KeyboardEvent) => key === 'Escape' && hide()}
        className="relative z-1 grid size-11 cursor-help place-items-center rounded-full"
      >
        <span className="grid size-5.5 place-items-center rounded-full bg-notice text-ink ring-2 ring-white">
          <Icon name="exclamation" className="size-4" />
        </span>
      </button>
      <span
        role="tooltip"
        id={id}
        className={`absolute top-19 -left-9.5 z-5 w-60 rounded-xl bg-ink px-3.5 py-3 text-[15px] leading-snug text-white shadow-lg ${open ? '' : 'hidden'}`}
      >
        {children}
      </span>
    </span>
  )
}
