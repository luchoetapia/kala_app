import { useRef, useState } from 'react'
import { Button } from '../../common/components/Button.tsx'
import { Calendar } from '../../common/components/Calendar.tsx'
import { Dropdown } from '../../common/components/Dropdown.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { Icon } from '../../common/components/Icon.tsx'
import { addDays, formatDay, mondayOf } from '../../common/helpers/calendar.ts'
import { capitalize, weekLabel } from './appointmentLabels.ts'

type Props = { day: string; today: string; mode: 'day' | 'week'; onChange: (day: string) => void }

/** Qué día o semana se mira. La fecha abre el almanaque, para ir a cualquier día. */
export function AgendaNav({ day, today, mode, onChange }: Props) {
  const [isOpen, setIsOpen] = useState(false)
  const dateRef = useRef<HTMLButtonElement>(null)
  const isWeek = mode === 'week'
  const monday = mondayOf(day)
  const step = isWeek ? 7 : 1
  const isNow = isWeek ? monday === mondayOf(today) : day === today

  return (
    <div className="flex items-center gap-1">
      <Button variant="ghost" size="icon" aria-label={isWeek ? 'Semana anterior' : 'Día anterior'} onClick={() => onChange(addDays(day, -step))} className="-ml-2.5">
        <Icon name="chevronLeft" className="size-5.5" />
      </Button>
      <Button variant="ghost" size="icon" aria-label={isWeek ? 'Semana siguiente' : 'Día siguiente'} onClick={() => onChange(addDays(day, step))}>
        <Icon name="chevronRight" className="size-5.5" />
      </Button>
      <Dropdown
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        panel={
          <Calendar
            value={day}
            today={today}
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
            <span aria-live="polite">
              {isWeek ? (
                weekLabel(monday, addDays(monday, 6))
              ) : (
                <>
                  {/* En el celular el día de la semana ya se ve abajo. */}
                  <span className="max-sm:hidden">{capitalize(formatDay(day, 'long')).split(' ')[0]} </span>
                  {formatDay(day, 'yearless')}
                </>
              )}
            </span>
            <Icon name="chevronDown" className="size-5" />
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
