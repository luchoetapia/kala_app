import { IMAGE_TYPES } from '@kala_app/shared'
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { type ResizeOptions, resizeImage } from '../helpers/resizeImage.ts'
import { Button } from './Button.tsx'

/** undefined deja la guardada; null la quita. */
export type ImageChange = Blob | null | undefined

type Props = {
  label: string
  optional?: boolean
  help?: string
  /** La URL de la guardada. */
  current: string | null
  change: ImageChange
  onChange: (change: ImageChange) => void
  resize: ResizeOptions
  /** Recibe la recién elegida, la guardada o null. */
  preview: (src: string | null) => ReactNode
}

/** Elige una imagen y la deja achicada en `change`; subirla le toca al formulario, al guardar. */
export function ImageField({ label, optional, help, current, change, onChange, resize, preview }: Props) {
  const id = useId()
  const fileRef = useRef<HTMLInputElement>(null)
  const pickRef = useRef<HTMLButtonElement>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const [preparing, setPreparing] = useState(false)
  const [failed, setFailed] = useState(false)
  const src = change === undefined ? current : change && picked

  // Libera la vista previa al reemplazarla o al cerrar.
  useEffect(() => () => URL.revokeObjectURL(picked ?? ''), [picked])

  async function pick(file: File | undefined) {
    if (!file) return
    setPreparing(true)
    setFailed(false)
    try {
      const image = await resizeImage(file, resize)
      setPicked(URL.createObjectURL(image))
      onChange(image)
    } catch {
      setFailed(true)
    } finally {
      setPreparing(false)
    }
  }

  function remove() {
    onChange(current ? null : undefined)
    setFailed(false)
    // El botón de quitar desaparece y se llevaría el foco.
    pickRef.current?.focus()
  }

  return (
    <div role="group" aria-labelledby={`${id}-label`} className="flex flex-col gap-2">
      <p id={`${id}-label`} className="font-semibold">
        {label}
        {optional && <span className="font-normal text-gray"> (opcional)</span>}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        {preview(src)}
        <Button
          ref={pickRef}
          variant="subtle"
          size="sm"
          disabled={preparing}
          aria-describedby={failed || help ? `${id}-hint` : undefined}
          onClick={() => fileRef.current?.click()}
        >
          {preparing ? 'Preparando…' : src ? 'Cambiar' : 'Subir'}
        </Button>
        {src && (
          <Button variant="text" size="sm" onClick={remove}>
            Quitar
          </Button>
        )}
      </div>
      <input
        ref={fileRef}
        type="file"
        hidden
        accept={IMAGE_TYPES.join()}
        onChange={(event) => {
          void pick(event.target.files?.[0])
          // Para poder volver a elegir el mismo archivo.
          event.target.value = ''
        }}
      />
      {(failed || help) && (
        <p
          id={`${id}-hint`}
          role={failed ? 'alert' : undefined}
          className={`text-[15px] leading-snug ${failed ? 'text-danger' : 'text-gray'}`}
        >
          {failed ? 'No pudimos leer esa imagen. Probá con una JPG o PNG.' : help}
        </p>
      )}
    </div>
  )
}
