import type { ComponentProps } from 'react'
import { Field, type FieldProps } from './Field.tsx'
import { Icon } from './Icon.tsx'

type Props = FieldProps & {
  options: { value: string; label: string }[]
} & Omit<ComponentProps<'select'>, 'id' | 'className' | 'children'>

export function Select({ label, optional, help, error, className, options, ...props }: Props) {
  return (
    <Field {...{ label, optional, help, error, className }}>
      {(control) => (
        <>
          <select {...props} {...control} className={`${control.className} h-13 cursor-pointer appearance-none pr-11`}>
            {options.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <Icon name="chevronDown" className="pointer-events-none absolute top-4 right-4 size-5" />
        </>
      )}
    </Field>
  )
}
