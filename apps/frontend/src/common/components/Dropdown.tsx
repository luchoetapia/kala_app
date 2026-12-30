import { type ReactNode, useEffect, useId, useLayoutEffect, useRef } from 'react'

type Props = {
  isOpen: boolean
  /** Al tocar afuera, salir con Tab o con Escape. */
  onClose: () => void
  /** El campo que la abre. */
  children: ReactNode
  /** Lo que se despliega. */
  panel: ReactNode
  /** Tan ancha como el campo. */
  matchWidth?: boolean
}

/** Una ventana pegada a un campo, por encima de todo y también dentro de un modal. */
export function Dropdown({ isOpen, onClose, children, panel, matchWidth }: Props) {
  const anchorName = `--${useId()}`
  const rootRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    panelRef.current?.togglePopover(isOpen)
  }, [isOpen])

  // En el celular, tocar afuera no siempre le saca el foco al campo.
  useEffect(() => {
    if (!isOpen) return
    const closeOutside = (event: PointerEvent) => {
      if (rootRef.current?.contains(event.target as Node)) return
      // En el fondo de un modal, el primer toque cierra solo esto.
      if (event.target instanceof HTMLDialogElement) event.preventDefault()
      onClose()
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [isOpen, onClose])

  return (
    <div
      ref={rootRef}
      style={{ anchorName }}
      onBlur={({ currentTarget, relatedTarget }) => relatedTarget && !currentTarget.contains(relatedTarget) && onClose()}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !isOpen) return
        // Sin esto también se cerraría el modal.
        event.preventDefault()
        rootRef.current!.querySelector<HTMLElement>('input, button')?.focus()
        onClose()
      }}
    >
      {children}
      <div
        ref={panelRef}
        popover="manual"
        style={{ positionAnchor: anchorName }}
        // Tocar una opción no le saca el foco al campo.
        onMouseDown={(event) => !(event.target instanceof HTMLInputElement) && event.preventDefault()}
        className={`surface-white inset-auto m-0 my-1.5 max-w-[calc(100vw-24px)] rounded-[14px] border border-line p-1.5 text-base shadow-lg [position-area:bottom_span-right] [position-try-fallbacks:flip-block,flip-inline,flip-block_flip-inline] ${matchWidth ? 'w-[anchor-size(width)] min-w-52' : ''}`}
      >
        {isOpen && panel}
      </div>
    </div>
  )
}
