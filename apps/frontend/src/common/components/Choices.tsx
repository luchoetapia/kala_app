import { Button } from './Button.tsx'

type Props<T extends string> = {
  label: string
  /** Sin la etiqueta a la vista: los lectores de pantalla la leen igual. */
  hideLabel?: boolean
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}

/** Pocas opciones, todas a la vista: se elige una. */
export function Choices<T extends string>({ label, hideLabel, options, value, onChange }: Props<T>) {
  return (
    <fieldset>
      <legend className={hideLabel ? 'sr-only' : 'mb-2 font-semibold'}>{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <Button
            key={option.value}
            variant={option.value === value ? 'selected' : 'subtle'}
            size="sm"
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </Button>
        ))}
      </div>
    </fieldset>
  )
}
