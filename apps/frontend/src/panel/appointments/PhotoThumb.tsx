import type { PhotoKind } from '@kala_app/shared'
import { Icon } from '../../common/components/Icon.tsx'
import { photoName, photoTag } from './appointmentLabels.ts'

type Props = {
  kind: PhotoKind
  url: string | null
  /** Ocupa todo el ancho que tenga. */
  large?: boolean
  onOpen?: () => void
  /** Suma un botón para guardarla sin abrirla. */
  downloadUrl?: string
}

/** Una foto con su tipo; al tocarla se amplía. */
export function PhotoThumb({ kind, url, large, onOpen, downloadUrl }: Props) {
  const label = photoTag(kind)
  const content = (
    <>
      {url ? (
        <img src={url} alt="" className="size-full object-cover" />
      ) : (
        <span className="grid size-full place-items-center px-2 pb-6 text-center text-sm leading-tight text-gray">No se pudo cargar</span>
      )}
      {label && (
        <span className="absolute bottom-1.5 left-1.5 rounded-md bg-ink/80 px-1.5 text-sm font-semibold text-white">{label}</span>
      )}
    </>
  )
  const look = `relative block ${large ? 'aspect-square w-full' : 'size-26'} overflow-hidden rounded-xl border border-line bg-mist`
  if (!url || !onOpen) return <span className={look}>{content}</span>
  return (
    <div className="relative">
      <button
        type="button"
        aria-label={`Ampliar ${photoName(kind)}`}
        onClick={onOpen}
        className={`${look} cursor-pointer transition hover:ring-2 hover:ring-brand-edge motion-reduce:transition-none`}
      >
        {content}
      </button>
      {downloadUrl && (
        <a
          href={downloadUrl}
          aria-label={`Descargar ${photoName(kind)}`}
          title="Descargar"
          className="absolute top-1.5 right-1.5 grid size-10 place-items-center rounded-lg bg-ink/80 text-white transition-colors after:absolute after:-inset-1 hover:bg-ink motion-reduce:transition-none"
        >
          <Icon name="download" className="size-5" />
        </a>
      )}
    </div>
  )
}
