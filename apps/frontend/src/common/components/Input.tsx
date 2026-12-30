import { type ComponentProps, type ReactNode, useId, useState } from 'react'
import { Button } from './Button.tsx'
import { Field, type FieldProps } from './Field.tsx'
import { Icon } from './Icon.tsx'

type Props = FieldProps & {
  /** Un ícono o un símbolo al principio, como $. */
  start?: ReactNode
  /** Un símbolo al final, como %. */
  end?: string
  /** Valores para elegir; se puede escribir otro. */
  suggestions?: string[]
  /** Para un texto de varios renglones. `grow` arranca en uno y crece al escribir. */
  multiline?: boolean | 'grow'
} & Omit<ComponentProps<'input'>, 'id' | 'className'>

/** Con `type="password"` suma el botón para ver lo escrito. */
export function Input({
  label,
  optional,
  help,
  error,
  compact,
  className,
  start,
  end,
  suggestions,
  multiline,
  type = 'text',
  ...props
}: Props) {
  const listId = useId()
  const [visible, setVisible] = useState(false)
  const isPassword = type === 'password'

  return (
    <Field {...{ label, optional, help, error, compact, className }}>
      {(control) =>
        multiline ? (
          <textarea
            rows={multiline === 'grow' ? 1 : 3}
            {...(props as unknown as ComponentProps<'textarea'>)}
            {...control}
            className={`${control.className} block resize-y py-3 leading-normal ${multiline === 'grow' ? 'field-sizing-content' : ''}`}
          />
        ) : (
          <>
            {start && (
              <span aria-hidden="true" className="absolute inset-y-0 left-4 flex items-center text-[17px] text-gray">
                {start}
              </span>
            )}
            <input
              {...props}
              {...control}
              type={isPassword && visible ? 'text' : type}
              list={suggestions && listId}
              className={`${control.className} ${compact ? 'max-sm:[&::-webkit-calendar-picker-indicator]:hidden' : 'h-13'} ${isPassword ? 'pr-14' : end ? 'pr-11' : ''} ${typeof start === 'string' ? 'pl-8.5' : start ? 'pl-12.5' : ''}`}
            />
            {end && (
              <span aria-hidden="true" className="absolute inset-y-0 right-4 flex items-center text-[17px] text-gray">
                {end}
              </span>
            )}
            {suggestions && (
              <datalist id={listId}>
                {suggestions.map((value) => (
                  <option key={value} value={value} />
                ))}
              </datalist>
            )}
            {isPassword && (
              <Button
                variant="text"
                size="sm"
                aria-label={visible ? 'Ocultar la contraseña' : 'Ver la contraseña'}
                onClick={() => setVisible(!visible)}
                className="absolute top-1 right-1 w-11"
              >
                <Icon name={visible ? 'eye' : 'eyeClosed'} />
              </Button>
            )}
          </>
        )
      }
    </Field>
  )
}
