import { type CSSProperties, useRef } from 'react'
import { Icon } from '../../common/components/Icon.tsx'
import { BusinessBrand } from './BusinessBrand.tsx'
import { SidebarContent } from './SidebarContent.tsx'

const iconButton =
  'grid size-11 flex-none cursor-pointer place-items-center rounded-xl transition-colors hover:bg-current/8 focus-visible:outline-current'

/** El mismo menú en el celular: una barra arriba y un cajón que entra desde la izquierda. */
export function MobileMenu({ style }: { style: CSSProperties }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const close = () => dialogRef.current?.close()

  return (
    <>
      <header
        style={style}
        className="sticky top-0 z-10 flex h-17 items-center gap-3 border-b border-line px-5 md:hidden"
      >
        <BusinessBrand />
        <button
          type="button"
          aria-label="Abrir el menú"
          onClick={() => dialogRef.current?.showModal()}
          className={`ml-auto ${iconButton}`}
        >
          <Icon name="menu" />
        </button>
      </header>
      <dialog
        ref={dialogRef}
        aria-label="Menú"
        style={style}
        // El contenido ocupa todo el cajón: un clic en el propio dialog es un clic afuera.
        onClick={(event) => event.target === event.currentTarget && close()}
        className="m-0 h-dvh max-h-none w-72 max-w-[85vw] -translate-x-full transition-[translate,display,overlay] transition-discrete duration-300 ease-out backdrop:bg-ink/50 backdrop:opacity-0 backdrop:transition-opacity backdrop:duration-300 open:translate-x-0 open:backdrop:opacity-100 motion-reduce:transition-none starting:open:-translate-x-full starting:open:backdrop:opacity-0"
      >
        <SidebarContent onNavigate={close} />
        <button
          type="button"
          aria-label="Cerrar el menú"
          onClick={close}
          className={`absolute top-4 right-3 ${iconButton}`}
        >
          <Icon name="close" />
        </button>
      </dialog>
    </>
  )
}
