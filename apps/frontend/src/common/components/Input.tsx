import { type ComponentProps, useId, useState } from 'react'
import { Button } from './Button.tsx'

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
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-6"
            >
              {visible ? (
                <>
                  <path d="M2.5 12C4.5 8 8 5.5 12 5.5s7.5 2.5 9.5 6.5c-2 4-5.5 6.5-9.5 6.5S4.5 16 2.5 12Z" />
                  <circle cx="12" cy="12" r="3" />
                </>
              ) : (
                <path d="M2.5 9.5c2 3.5 5.5 5.5 9.5 5.5s7.5-2 9.5-5.5M4.8 12.5 3 15M9 14.7 8.2 17.7M15 14.7l.8 3M19.2 12.5 21 15" />
              )}
            </svg>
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
