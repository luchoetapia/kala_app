import { type ComponentProps, useId, useState } from 'react'
import { Button } from './Button.tsx'
import { Icon } from './Icon.tsx'

type Props = {
  label: string
  help?: string
  /** Reemplaza a la ayuda y marca el campo. */
  error?: string
  /** Solo para ubicarlo: ancho y márgenes. */
  className?: string
} & Omit<ComponentProps<'input'>, 'id' | 'className'>

/** Con `type="password"` suma el botón para ver lo escrito. */
export function Input({ label, help, error, type = 'text', className = '', ...props }: Props) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  const isPassword = type === 'password'
  const hint = error ?? help

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      <div className="relative">
        <input
          {...props}
          id={id}
          type={isPassword && visible ? 'text' : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={hint && `${id}-hint`}
          className={`h-13 w-full rounded-xl border bg-white px-4 text-[17px] text-ink ${error ? 'border-danger' : 'border-gray'} ${isPassword ? 'pr-14' : ''}`}
        />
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
      </div>
      {hint && (
        <p id={`${id}-hint`} className={`text-[15px] leading-snug ${error ? 'text-danger' : 'text-gray'}`}>
          {hint}
        </p>
      )}
    </div>
  )
}
