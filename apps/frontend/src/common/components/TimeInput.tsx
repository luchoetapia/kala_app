import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { parseTime } from '../helpers/calendar.ts'
import { pickerInputMode, type TypedProps, useTyped } from '../helpers/useTyped.ts'
import { Dropdown } from './Dropdown.tsx'
import { Field, type FieldProps } from './Field.tsx'
import { Icon } from './Icon.tsx'

const STEP = 5
const DAY = 24 * 60
const pad = (n: number) => `${n}`.padStart(2, '0')
const HOURS = Array.from({ length: 24 }, (_, i) => pad(i))
const MINUTES = Array.from({ length: 60 / STEP }, (_, i) => pad(i * STEP))

/** Una hora, 09:30: se elige o se escribe, como 930. Las flechas la mueven de a 5 minutos. */
export function TimeInput({ value, defaultValue, onChange, name, ...field }: FieldProps & TypedProps) {
  const [isOpen, setIsOpen] = useState(false)
  const typed = useTyped({ value, defaultValue, onChange }, parseTime)
  const [hour = '', minute = ''] = parseTime(typed.current)?.split(':') ?? []

  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
    event.preventDefault()
    const now = hour ? Number(hour) * 60 + Number(minute) : 9 * 60
    const step = !hour ? 0 : event.key === 'ArrowUp' ? STEP : -STEP
    const next = (now + step + DAY) % DAY
    typed.choose(`${pad(Math.floor(next / 60))}:${pad(next % 60)}`)
  }

  return (
    <Field {...field}>
      {(control) => (
        <Dropdown
          isOpen={isOpen}
          onClose={() => setIsOpen(false)}
          panel={
            <div className="flex gap-1.5">
              <Column label="Hora" options={HOURS} value={hour} onPick={(h) => typed.choose(`${h}:${minute || '00'}`)} />
              <Column
                label="Minutos"
                options={MINUTES}
                value={minute}
                onPick={(m) => {
                  typed.choose(`${hour || '09'}:${m}`)
                  setIsOpen(false)
                }}
              />
            </div>
          }
        >
          <input
            type="text"
            inputMode={pickerInputMode()}
            placeholder="hh:mm"
            autoComplete="off"
            value={typed.text}
            onChange={(event) => typed.write(event.target.value)}
            onBlur={typed.finish}
            onClick={() => setIsOpen(true)}
            onKeyDown={onKeyDown}
            {...control}
            className={`${control.className} tabular-nums placeholder:text-gray ${field.compact ? '' : 'h-13 pr-11'}`}
          />
          {name && <input type="hidden" name={name} value={typed.current} />}
          <Icon
            name="clock"
            className={`pointer-events-none absolute size-5 ${field.compact ? 'top-3 right-3 max-sm:hidden' : 'top-4 right-4'}`}
          />
        </Dropdown>
      )}
    </Field>
  )
}

type ColumnProps = { label: string; options: string[]; value: string; onPick: (option: string) => void }

/** Para el mouse y el dedo: con el teclado se escribe en el campo. */
function Column({ label, options, value, onPick }: ColumnProps) {
  const chosenRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const chosen = chosenRef.current
    if (chosen) chosen.parentElement!.scrollTop = chosen.offsetTop - chosen.parentElement!.offsetTop - 92
  }, [])

  return (
    <div className="flex flex-col">
      <p className="pb-1 text-center text-sm font-medium text-gray">{label}</p>
      <div role="group" aria-label={label} className="flex h-56 w-20 flex-col gap-0.5 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
        {options.map((option) => (
          <button
            key={option}
            // Sin hora elegida arranca en la mañana.
            ref={option === value || (!value && option === '09') ? chosenRef : undefined}
            type="button"
            tabIndex={-1}
            aria-pressed={option === value}
            onClick={() => onPick(option)}
            className={`min-h-11 flex-none cursor-pointer rounded-[10px] tabular-nums ${option === value ? 'bg-brand font-semibold text-on-brand' : 'hover:bg-hover hover:text-on-hover'}`}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  )
}
