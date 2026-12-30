import type { CustomValue } from '@kala_app/shared'
import { Button } from '../../common/components/Button.tsx'
import { DateInput } from '../../common/components/DateInput.tsx'
import { Input } from '../../common/components/Input.tsx'
import { TimeInput } from '../../common/components/TimeInput.tsx'
import { formatDecimal } from '../../common/helpers/format.ts'
import { useToday } from '../useNow.ts'
import { type Choice, isTyped } from './readCustomValue.ts'
import type { CustomField } from './useCustomFields.ts'

type Props = {
  field: CustomField
  /** Lo guardado. */
  value: CustomValue | undefined
  choice: Choice | undefined
  onChoose: (choice: Choice) => void
  error?: string
  onEdit: () => void
}

export function CustomFieldInput({ field, value, choice, onChoose, error, onEdit }: Props) {
  const { id, label, type, options, unit } = field
  const today = useToday()

  if (isTyped(field)) {
    const saved = typeof value === 'number' ? formatDecimal(value) : value === undefined ? '' : `${value}`
    const picker = { label, name: id, defaultValue: saved, error, onChange: onEdit, className: 'max-w-64' }
    if (type === 'date') return <DateInput {...picker} today={today} />
    if (type === 'time') return <TimeInput {...picker} />
    return (
      <Input
        label={label}
        name={id}
        defaultValue={saved}
        autoComplete="off"
        error={error}
        {...(type === 'text'
          ? { multiline: 'grow', maxLength: 1000 }
          : { inputMode: 'decimal', end: unit ?? undefined })}
        className={type === 'text' ? '' : 'max-w-64'}
      />
    )
  }

  const choices =
    type === 'boolean' ? [{ value: true, label: 'Sí' }, { value: false, label: 'No' }] : options.map((o) => ({ value: o.id, label: o.label }))
  const several = Array.isArray(choice) ? choice : []

  function toggle(chosen: boolean, option: string | boolean) {
    if (type !== 'multiple_choice') return onChoose(chosen ? null : option)
    const next = chosen ? several.filter((other) => other !== option) : [...several, `${option}`]
    onChoose(next.length ? next : null)
  }

  return (
    <fieldset>
      <legend className="mb-2 font-semibold">
        {label}
        {type === 'multiple_choice' && <span className="font-normal text-gray"> (podés elegir varias)</span>}
      </legend>
      <div className="flex flex-wrap gap-2">
        {choices.map((option) => {
          const chosen = choice === option.value || several.includes(`${option.value}`)
          return (
            <Button
              key={option.label}
              variant={chosen ? 'selected' : 'outline'}
              size="sm"
              aria-pressed={chosen}
              onClick={() => toggle(chosen, option.value)}
            >
              {option.label}
            </Button>
          )
        })}
      </div>
    </fieldset>
  )
}
