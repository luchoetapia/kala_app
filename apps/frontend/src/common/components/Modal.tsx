import { type ReactNode, useEffect, useId, useRef } from 'react'
import { Button } from './Button.tsx'
import { Heading } from './Heading.tsx'
import { Icon } from './Icon.tsx'

const sizes = { md: 'max-w-[560px]', lg: 'max-w-[620px]' }

type Props = {
  title: string
  /** El título con el color del negocio. */
  brand?: boolean
  subtitle?: string
  /** Antes del título, como un avatar. */
  start?: ReactNode
  /** `lg` es para formularios con filas anchas. */
  size?: keyof typeof sizes
  /** También al tocar afuera o con Escape. */
  onClose: () => void
  children: ReactNode
}

/** Se abre al montarla y se cierra al sacarla. En el celular sube desde abajo. Adentro van `ModalBody` y `ModalFooter`. */
export function Modal({ title, brand, subtitle, start, size = 'md', onClose, children }: Props) {
  const titleId = useId()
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

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      // En React, el cierre de otra ventana abierta desde adentro también llega acá.
      onClose={(event) => event.target === event.currentTarget && onClose()}
      // El contenido ocupa toda la ventana: un clic en el propio dialog es un clic afuera.
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
      className={`surface-white m-auto max-h-[calc(100dvh-48px)] w-full ${sizes[size]} overflow-hidden rounded-[20px] transition duration-200 ease-out backdrop:bg-ink/50 open:flex motion-reduce:transition-none max-sm:mb-0 max-sm:max-w-none max-sm:rounded-b-none starting:open:translate-y-4 starting:open:opacity-0`}
    >
      <div className="flex min-h-0 w-full flex-col">
        <div className="flex items-start gap-3 pt-5.5 pr-4 pb-3.5 pl-7">
          {start}
          <div className="flex min-w-0 flex-1 flex-col gap-1 pt-1.5 wrap-anywhere">
            <div id={titleId}>
              <Heading as="h2" size="sm" brand={brand}>
                {title}
              </Heading>
            </div>
            {subtitle && <p className="text-gray">{subtitle}</p>}
          </div>
          <Button variant="ghost" size="icon" aria-label="Cerrar" onClick={onClose}>
            <Icon name="close" />
          </Button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

/** Lo que se desplaza si no entra. */
export function ModalBody({ children }: { children: ReactNode }) {
  return <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-7 pt-1.5 pb-6">{children}</div>
}

/** Los botones: quedan siempre a la vista. */
export function ModalFooter({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap justify-end gap-3 border-t border-divider px-7 pt-4.5 pb-6">{children}</div>
}
