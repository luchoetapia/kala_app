import { type ComponentProps, type KeyboardEvent, type ReactNode, useId, useState } from 'react'
import { optionId } from '../helpers/options.ts'
import { Dropdown } from './Dropdown.tsx'
import { Field, type FieldProps } from './Field.tsx'
import { type Option, OptionList } from './OptionList.tsx'

type Props = FieldProps & {
  value: string
  onChange: (text: string) => void
  /** Las que coinciden con lo escrito. Sin ninguna, no se despliega. */
  options: Option[]
  onPick: (option: Option) => void
  /** Enter elige la primera; si no, deja lo escrito. */
  autoPick?: boolean
  /** Un ícono al principio. */
  start?: ReactNode
} & Omit<ComponentProps<'input'>, 'id' | 'className' | 'value' | 'onChange'>

/** Un texto con opciones que aparecen al escribir. */
export function Combobox({
  label,
  optional,
  help,
  error,
  compact,
  className,
  value,
  onChange,
  options,
  onPick,
  autoPick,
  start,
  ...props
}: Props) {
  const listId = useId()
  const first = autoPick ? 0 : -1
  const [wantsOpen, setWantsOpen] = useState(false)
  const [active, setActive] = useState(first)
  const isOpen = wantsOpen && options.length > 0

  function open() {
    setActive(first)
    setWantsOpen(true)
  }

  function pick(index: number) {
    setWantsOpen(false)
    onPick(options[index])
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown' && isOpen) setActive(Math.min(active + 1, options.length - 1))
    else if (event.key === 'ArrowDown') open()
    else if (event.key === 'ArrowUp' && isOpen) setActive(Math.max(active - 1, first))
    else if (event.key === 'Enter' && isOpen && options[active]) pick(active)
    else return
    event.preventDefault()
  }

  return (
    <Field {...{ label, optional, help, error, compact, className }}>
      {(control) => (
        <Dropdown
          isOpen={isOpen}
          onClose={() => setWantsOpen(false)}
          matchWidth
          panel={
            <OptionList id={listId} label={label} options={options} active={active} onHover={setActive} onPick={pick} />
          }
        >
          {start && (
            <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-gray">
              {start}
            </span>
          )}
          <input
            type="text"
            autoComplete="off"
            {...props}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={isOpen}
            aria-controls={isOpen ? listId : undefined}
            aria-activedescendant={isOpen && options[active] ? optionId(listId, active) : undefined}
            value={value}
            onChange={(event) => {
              onChange(event.target.value)
              open()
            }}
            onClick={open}
            onKeyDown={onKeyDown}
            {...control}
            className={`${control.className} ${compact ? '' : 'h-13'} ${start ? 'pl-12.5' : ''}`}
          />
        </Dropdown>
      )}
    </Field>
  )
}
