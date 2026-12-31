import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { addDays, addMonths, formatDay, monthWeeks, weekdayOf } from '../helpers/calendar.ts'
import { Button } from './Button.tsx'
import { Icon } from './Icon.tsx'

type Props = {
  /** El día elegido, o vacío. */
  value: string
  today: string
  onPick: (date: string) => void
  /** El último que se puede elegir. */
  max?: string
  /** Con el foco en el día, para seguir con el teclado. */
  autoFocus?: boolean
}

/** Un almanaque para elegir un día. Con el teclado: flechas, Inicio, Fin, y Re Pág y Av Pág para el mes. */
export function Calendar({ value, today, onPick, max, autoFocus }: Props) {
  const [day, setDay] = useState(value || today)
  const focusedRef = useRef<HTMLButtonElement>(null)
  const followFocus = useRef(autoFocus)
  const month = day.slice(0, 7)

  useEffect(() => {
    if (followFocus.current) focusedRef.current?.focus()
  }, [day])

  const goTo = (date: string) => setDay(max && date > max ? max : date)

  const moveMonth = (months: number) => {
    followFocus.current = false
    goTo(addMonths(day, months))
  }

  function onKeyDown(event: KeyboardEvent) {
    const next: Record<string, () => string> = {
      ArrowLeft: () => addDays(day, -1),
      ArrowRight: () => addDays(day, 1),
      ArrowUp: () => addDays(day, -7),
      ArrowDown: () => addDays(day, 7),
      Home: () => addDays(day, 1 - weekdayOf(day)),
      End: () => addDays(day, 7 - weekdayOf(day)),
      PageUp: () => addMonths(day, -1),
      PageDown: () => addMonths(day, 1),
    }
    if (!next[event.key]) return
    event.preventDefault()
    followFocus.current = true
    goTo(next[event.key]())
  }

  return (
    <div className="w-75 p-1.5">
      <div className="mb-1 flex items-center justify-between">
        <Button variant="ghost" size="icon" aria-label="Mes anterior" onClick={() => moveMonth(-1)}>
          <Icon name="chevronLeft" className="size-5.5" />
        </Button>
        <p aria-live="polite" className="font-semibold first-letter:uppercase">
          {formatDay(day, 'month')} {day.slice(0, 4)}
        </p>
        <Button variant="ghost" size="icon" aria-label="Mes siguiente" disabled={!!max && month >= max.slice(0, 7)} onClick={() => moveMonth(1)}>
          <Icon name="chevronRight" className="size-5.5" />
        </Button>
      </div>
      <table role="grid" className="w-full table-fixed border-collapse text-center tabular-nums" onKeyDown={onKeyDown}>
        <thead>
          <tr>
            {monthWeeks(day)[0].map((date) => (
              <th key={date} scope="col" className="h-8 text-sm font-medium text-gray">
                {formatDay(date, 'short').slice(0, 2)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {monthWeeks(day).map((week) => (
            <tr key={week[0]}>
              {week.map((date) => {
                const isChosen = date === value
                const isOther = date.slice(0, 7) !== month
                return (
                  <td key={date} aria-selected={isChosen} className="p-0">
                    <button
                      ref={date === day ? focusedRef : undefined}
                      type="button"
                      tabIndex={date === day ? 0 : -1}
                      aria-label={formatDay(date, 'long')}
                      aria-current={date === today ? 'date' : undefined}
                      disabled={!!max && date > max}
                      onClick={() => onPick(date)}
                      className={`size-10 cursor-pointer rounded-[10px] disabled:cursor-not-allowed disabled:opacity-40 ${isChosen ? 'bg-brand font-semibold text-on-brand' : `not-disabled:hover:bg-hover not-disabled:hover:text-on-hover ${isOther ? 'text-gray' : ''}`} ${date === today ? 'border border-current font-semibold' : ''}`}
                    >
                      {Number(date.slice(8))}
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
