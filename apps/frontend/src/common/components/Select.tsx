import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react'
import { matches, optionId } from '../helpers/options.ts'
import { Dropdown } from './Dropdown.tsx'
import { Field, type FieldProps } from './Field.tsx'
import { Icon } from './Icon.tsx'
import { type Option, OptionList } from './OptionList.tsx'

const TYPING_MS = 600

type Props<T extends string> = FieldProps & {
  options: Option<T>[]
  value: T | ''
  onChange: (value: T) => void
  /** Lo que se lee mientras no hay nada elegido. */
  placeholder?: string
  /** Con un buscador, para listas largas. */
  searchable?: boolean
  /** Avisa lo que se escribe en el buscador, para traer más opciones. */
  onSearch?: (search: string) => void
  /** Todavía están llegando. */
  searching?: boolean
  disabled?: boolean
}

/** Una lista para elegir. Con el teclado: flechas, Enter, o las primeras letras de una opción. */
export function Select<T extends string>({
  options,
  value,
  onChange,
  placeholder = 'Elegí una opción',
  searchable,
  onSearch,
  searching,
  disabled,
  ...field
}: Props<T>) {
  const listId = useId()
  const searchRef = useRef<HTMLInputElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const typed = useRef({ text: '', at: 0 })
  const [isOpen, setIsOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [active, setActive] = useState(-1)
  const shown = searchable ? options.filter(({ label }) => matches(label, search)) : options
  const chosen = options.find((option) => option.value === value)

  // Recién acá la ventana está a la vista y puede recibir el foco.
  useEffect(() => {
    if (isOpen) searchRef.current?.focus()
  }, [isOpen])

  function changeSearch(text: string) {
    setSearch(text)
    onSearch?.(text)
  }

  function open() {
    changeSearch('')
    setActive(Math.max(0, options.findIndex((option) => option.value === value)))
    setIsOpen(true)
    // Safari no le da el foco a un botón al tocarlo.
    buttonRef.current!.focus()
  }

  function close() {
    typed.current.text = ''
    setIsOpen(false)
    buttonRef.current!.focus()
  }

  function pick(index: number) {
    const option = shown[index]
    if (!option) return
    close()
    if (option.value !== value) onChange(option.value)
  }

  function jumpTo(letter: string) {
    const now = Date.now()
    typed.current = { text: now - typed.current.at < TYPING_MS ? typed.current.text + letter : letter, at: now }
    const index = options.findIndex(({ label }) => matches(label, typed.current.text, true))
    if (index < 0) return
    if (!isOpen) open()
    setActive(index)
  }

  function onKeyDown(event: KeyboardEvent) {
    const { key } = event
    const isLetter = key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey
    const last = shown.length - 1
    const moves: Record<string, number> = {
      ArrowDown: Math.min(active + 1, last),
      ArrowUp: Math.max(active - 1, 0),
      ...(!searchable && { Home: 0, End: last }),
    }
    if (key === 'Tab') return isOpen && close()
    if (!isOpen && (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Enter' || key === ' ')) open()
    else if (isOpen && key in moves) setActive(moves[key])
    else if (isOpen && (key === 'Enter' || (key === ' ' && !searchable))) pick(active)
    else if (isLetter && key !== ' ' && !searchable) jumpTo(key)
    else return
    event.preventDefault()
  }

  const listProps = {
    'aria-controls': isOpen ? listId : undefined,
    'aria-activedescendant': isOpen && shown[active] ? optionId(listId, active) : undefined,
  }

  return (
    <Field {...field}>
      {(control) => (
        <Dropdown
          isOpen={isOpen}
          onClose={() => {
            typed.current.text = ''
            setIsOpen(false)
          }}
          matchWidth
          panel={
            <div onKeyDown={searchable ? onKeyDown : undefined}>
              {searchable && (
                <div className="relative mb-1.5">
                  <Icon name="search" className="pointer-events-none absolute top-3 left-3 size-5 text-gray" />
                  <input
                    ref={searchRef}
                    type="search"
                    role="combobox"
                    aria-expanded
                    aria-label={`Buscar en ${field.label}`}
                    {...listProps}
                    autoComplete="off"
                    value={search}
                    onChange={(event) => {
                      changeSearch(event.target.value)
                      setActive(0)
                    }}
                    className="h-11 w-full rounded-[10px] bg-mist pr-3 pl-10.5 text-[17px] text-ink"
                  />
                </div>
              )}
              <OptionList
                id={listId}
                label={field.label}
                options={shown}
                value={value}
                active={active}
                onHover={setActive}
                onPick={pick}
              />
              {!shown.length && <p className="px-3 py-2.5 text-gray">{searching ? 'Buscando…' : 'Nada coincide con lo que buscás.'}</p>}
            </div>
          }
        >
          <button
            ref={buttonRef}
            type="button"
            role="combobox"
            aria-haspopup="listbox"
            aria-expanded={isOpen}
            {...listProps}
            disabled={disabled}
            onClick={() => (isOpen ? close() : open())}
            onKeyDown={onKeyDown}
            {...control}
            className={`${control.className} flex cursor-pointer items-center gap-2 text-left disabled:cursor-not-allowed ${field.compact ? '' : 'h-13'}`}
          >
            <span className={`min-w-0 flex-1 truncate ${value && chosen ? '' : 'text-gray'}`}>{chosen?.label ?? placeholder}</span>
            <Icon name="chevronDown" className={`size-5 transition-transform motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`} />
          </button>
        </Dropdown>
      )}
    </Field>
  )
}
