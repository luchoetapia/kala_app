import { type ReactNode, useId } from 'react'

export type FieldProps = {
  label: string
  /** Lo aclara al lado de la etiqueta. */
  optional?: boolean
  help?: string
  /** Reemplaza a la ayuda y marca el campo. */
  error?: string
  /** Solo para ubicarlo: ancho y márgenes. */
  className?: string
}

type ControlProps = { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string; className: string }

/** La etiqueta, el borde y la ayuda que comparten `Input` y `Select`. */
export function Field({
  label,
  optional,
  help,
  error,
  className = '',
  children,
}: FieldProps & { children: (control: ControlProps) => ReactNode }) {
  const id = useId()
  const hint = error ?? help

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <label htmlFor={id} className="font-semibold">
        {label}
        {optional && <span className="font-normal text-gray"> (opcional)</span>}
      </label>
      <div className="relative">
        {children({
          id,
          'aria-invalid': error ? true : undefined,
          'aria-describedby': hint && `${id}-hint`,
          className: `w-full rounded-xl border bg-white px-4 text-[17px] text-ink disabled:opacity-50 ${error ? 'border-danger' : 'border-gray'}`,
        })}
      </div>
      {hint && (
        <p id={`${id}-hint`} className={`text-[15px] leading-snug ${error ? 'text-danger' : 'text-gray'}`}>
          {hint}
        </p>
      )}
    </div>
  )
}
