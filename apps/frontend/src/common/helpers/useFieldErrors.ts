import { type FormEvent, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

type Issue = { path: readonly PropertyKey[] }

/** Los errores de un formulario validado con zod: el mensaje de cada campo sale de `messages`, por su `name`. */
export function useFieldErrors(messages: Record<string, string>) {
  const formRef = useRef<HTMLFormElement>(null)
  const [invalid, setInvalid] = useState<PropertyKey[]>([])

  const clearError = (name: string) => setInvalid((fields) => fields.filter((field) => field !== name))

  return {
    /** Para los campos que no avisan solos al `<form>`: listas, fechas y horas. */
    clearError,
    error: (field: string) => (invalid.includes(field) ? messages[field] : undefined),
    /** Los muestra y lleva al primero. */
    showErrors(issues: readonly Issue[]) {
      flushSync(() => setInvalid(issues.flatMap(({ path }) => path)))
      formRef.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus()
    },
    /** Van en el `<form>`. Un error se borra al corregir su campo, sin esperar a guardar de nuevo. */
    formProps: {
      ref: formRef,
      onChange({ target }: FormEvent<HTMLFormElement>) {
        if (target instanceof HTMLInputElement) clearError(target.name)
      },
    },
  }
}
