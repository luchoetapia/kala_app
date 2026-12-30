import { useId } from 'react'
import { Icon, type IconName } from '../../common/components/Icon.tsx'
import { alertService } from '../../common/services/alertService.ts'

type Props = {
  /** Qué dato es, para los lectores de pantalla. */
  label: string
  value: string
  write: { href: string; icon: IconName; label: string }
  copyLabel: string
}

const optionClass =
  'flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-[10px] px-3 transition-colors hover:bg-hover hover:text-on-hover'

/** Un teléfono o un email: al tocarlo ofrece escribir o copiarlo. */
export function ContactMenu({ label, value, write, copyLabel }: Props) {
  const id = useId()

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      alertService.success(`Copiaste ${value}.`)
    } catch {
      alertService.error('No pudimos copiarlo. Seleccionalo y copialo a mano.')
    }
  }

  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        aria-label={`${label} ${value}, ver opciones`}
        className="-mx-2 -my-2 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-[10px] px-2 text-right transition-colors hover:bg-hover hover:text-on-hover"
      >
        {value}
        <Icon name="chevronDown" className="size-4.5" />
      </button>
      <div
        id={id}
        popover="auto"
        onClick={(event) => event.currentTarget.hidePopover()}
        // Sin ancla explícita, el navegador usa el botón que la abre.
        className="surface-white inset-auto m-0 mt-1.5 rounded-[14px] border border-line p-1.5 text-base font-medium shadow-lg [position-area:bottom_span-left] [position-try-fallbacks:flip-block]"
      >
        <a href={write.href} target="_blank" rel="noreferrer" className={optionClass}>
          <Icon name={write.icon} className="size-5.5" />
          {write.label}
        </a>
        <button type="button" onClick={copy} className={optionClass}>
          <Icon name="copy" className="size-5.5" />
          {copyLabel}
        </button>
      </div>
    </>
  )
}
