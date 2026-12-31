import { type ReactNode, useRef, useState } from 'react'
import { Button } from '../../common/components/Button.tsx'
import { Calendar } from '../../common/components/Calendar.tsx'
import { Dropdown } from '../../common/components/Dropdown.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { Icon, type IconName } from '../../common/components/Icon.tsx'
import { addDays } from '../../common/helpers/calendar.ts'

type Props = {
  day: string
  today: string
  onChange: (day: string) => void
  /** Cuántos días mueven las flechas, y cómo se llaman. */
  step?: number
  previousLabel?: string
  nextLabel?: string
  /** El último día que se puede elegir. */
  max?: string
  /** Si ya se ve lo de hoy, no hace falta el botón para volver. */
  isNow: boolean
  /** El del botón que abre el almanaque. */
  icon?: IconName
  /** La fecha, escrita. */
  children: ReactNode
}

/** Qué fecha se mira: flechas, la fecha, que abre el almanaque, y volver a hoy. */
export function DateNav({
  day,
  today,
  onChange,
  step = 1,
  previousLabel = 'Día anterior',
  nextLabel = 'Día siguiente',
  max,
  isNow,
  icon = 'chevronDown',
  children,
}: Props) {
  const [isOpen, setIsOpen] = useState(false)
  const dateRef = useRef<HTMLButtonElement>(null)
  const next = addDays(day, step)

  return (
    <div className="flex items-center gap-1">
      <Button variant="ghost" size="icon" aria-label={previousLabel} onClick={() => onChange(addDays(day, -step))} className="-ml-2.5">
        <Icon name="chevronLeft" className="size-5.5" />
      </Button>
      <Button variant="ghost" size="icon" aria-label={nextLabel} disabled={!!max && next > max} onClick={() => onChange(next)}>
        <Icon name="chevronRight" className="size-5.5" />
      </Button>
      <Dropdown
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        panel={
          <Calendar
            value={day}
            today={today}
            max={max}
            autoFocus
            onPick={(picked) => {
              setIsOpen(false)
              dateRef.current!.focus()
              onChange(picked)
            }}
          />
        }
      >
        <Heading as="h2" size="sm">
          <button
            ref={dateRef}
            type="button"
            aria-expanded={isOpen}
            onClick={() => setIsOpen(!isOpen)}
            className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl px-2 text-left transition-colors hover:bg-hover hover:text-on-hover"
          >
            <span aria-live="polite">{children}</span>
            <Icon name={icon} className="size-5" />
          </button>
        </Heading>
      </Dropdown>
      {!isNow && (
        <Button variant="subtle" size="sm" onClick={() => onChange(today)} className="ml-2">
          Hoy
        </Button>
      )}
    </div>
  )
}
