import { useState } from 'react'

export type TypedProps = {
  /** Lo guardado, o lo que se escribió si no se entiende: lo rechaza quien valida. */
  value?: string
  /** Sin `value`, el campo guarda lo suyo y va en el formulario con `name`. */
  defaultValue?: string
  onChange?: (value: string) => void
  name?: string
}

/** Un campo que se puede escribir a mano: mientras se escribe no se reacomoda, y al salir queda prolijo. */
export function useTyped(
  { value, defaultValue = '', onChange }: TypedProps,
  parse: (text: string) => string | null,
  format: (value: string) => string = (text) => text,
) {
  const [own, setOwn] = useState(defaultValue)
  const [draft, setDraft] = useState<string | null>(null)
  const current = value ?? own

  function set(next: string) {
    setOwn(next)
    onChange?.(next)
  }

  return {
    current,
    text: draft ?? format(current),
    write(text: string) {
      setDraft(text)
      set(parse(text) ?? text.trim())
    },
    choose(next: string) {
      setDraft(null)
      set(next)
    },
    finish: () => setDraft(null),
  }
}

/** En una pantalla táctil se elige de la ventana: el teclado la taparía. */
export const pickerInputMode = () => (window.matchMedia('(pointer: coarse)').matches ? 'none' : 'numeric')
