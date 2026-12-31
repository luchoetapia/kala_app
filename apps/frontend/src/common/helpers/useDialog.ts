import { useEffect, useRef } from 'react'

/** Un `<dialog>` que se abre al montarlo y, al sacarlo, devuelve el foco a donde estaba. */
export function useDialog() {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const openerRef = useRef<Element>(null)

  useEffect(() => {
    const dialog = dialogRef.current!
    openerRef.current ??= document.activeElement
    if (!dialog.open) dialog.showModal()
    // El de un archivo está oculto y no recibe el foco.
    dialog.querySelector<HTMLElement>('form input:not([type=file])')?.focus()

    // Al sacarla de la página el navegador no devuelve el foco.
    return () => {
      if (!dialog.isConnected && openerRef.current instanceof HTMLElement) openerRef.current.focus()
    }
  }, [])

  return dialogRef
}
