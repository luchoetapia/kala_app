import { useRef, useState } from 'react'
import { formatDay, parseDate } from '../helpers/calendar.ts'
import { pickerInputMode, type TypedProps, useTyped } from '../helpers/useTyped.ts'
import { Button } from './Button.tsx'
import { Calendar } from './Calendar.tsx'
import { Dropdown } from './Dropdown.tsx'
import { Field, type FieldProps } from './Field.tsx'
import { Icon } from './Icon.tsx'

const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value)

type Props = FieldProps & TypedProps & { /** La fecha del negocio. */ today: string }

/** Una fecha, 2027-01-05: se elige del almanaque o se escribe, como 5/1. */
export function DateInput({ value, defaultValue, onChange, name, today, ...field }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState<'mouse' | 'keyboard' | null>(null)
  const typed = useTyped(
    { value, defaultValue, onChange },
    (text) => parseDate(text, today),
    (date) => (isDate(date) ? formatDay(date) : date),
  )
  const chosen = isDate(typed.current) ? typed.current : ''

  return (
    <Field {...field}>
      {(control) => (
        <Dropdown
          isOpen={open !== null}
          onClose={() => {
            // Con Escape, el foco vuelve del almanaque al campo.
            if (open === 'keyboard') inputRef.current!.focus()
            setOpen(null)
          }}
          panel={
            <Calendar
              // Al escribir otra fecha, el almanaque la sigue.
              key={chosen}
              value={chosen}
              today={today}
              autoFocus={open === 'keyboard'}
              onPick={(date) => {
                typed.choose(date)
                setOpen(null)
                inputRef.current!.focus()
              }}
            />
          }
        >
          <input
            ref={inputRef}
            type="text"
            inputMode={pickerInputMode()}
            placeholder="dd/mm/aaaa"
            autoComplete="off"
            value={typed.text}
            onChange={(event) => typed.write(event.target.value)}
            onBlur={typed.finish}
            onClick={() => setOpen('mouse')}
            onKeyDown={(event) => {
              if (event.key !== 'ArrowDown') return
              event.preventDefault()
              setOpen('keyboard')
            }}
            {...control}
            className={`${control.className} pr-12 tabular-nums placeholder:text-gray ${field.compact ? '' : 'h-13'}`}
          />
          {name && <input type="hidden" name={name} value={typed.current} />}
          <Button
            variant="ghost"
            size="icon"
            tabIndex={-1}
            aria-label="Abrir el almanaque"
            onClick={() => {
              inputRef.current!.focus()
              setOpen(open ? null : 'mouse')
            }}
            className={`absolute right-1 ${field.compact ? 'top-0' : 'top-1'}`}
          >
            <Icon name="calendar" className="size-5.5" />
          </Button>
        </Dropdown>
      )}
    </Field>
  )
}
