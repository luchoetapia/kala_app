import { IMAGE_TYPES, type PhotoKind } from '@kala_app/shared'
import { useRef, useState } from 'react'
import { Icon } from '../../common/components/Icon.tsx'
import { resizeImage } from '../../common/helpers/resizeImage.ts'
import { photoName } from './appointmentLabels.ts'
import type { Photo } from './completion.ts'
import { PhotoThumb } from './PhotoThumb.tsx'

// Primero la suelta: antes y después es solo para quien compara.
const BUTTONS: { kind: PhotoKind; label: string }[] = [
  { kind: 'other', label: 'Cargar foto' },
  { kind: 'before', label: 'Antes' },
  { kind: 'after', label: 'Después' },
]

const RESIZE = { max: 1600, type: 'image/jpeg' } as const

type Props = {
  photos: Photo[]
  onAdd: (photos: Photo[]) => void
  onRemove: (photo: Photo) => void
  /** Cuántas más admite el turno. */
  room: number
  onPreparing: (preparing: boolean) => void
}

/** Las fotos de un trabajo. Quedan achicadas en el formulario; subirlas le toca a quien lo guarda. */
export function PhotosField({ photos, onAdd, onRemove, room, onPreparing }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const kindRef = useRef<PhotoKind>('other')
  const [preparing, setPreparing] = useState<PhotoKind | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function pick(files: File[]) {
    if (!files.length) return
    const kind = kindRef.current
    setPreparing(kind)
    onPreparing(true)
    const ready: Photo[] = []
    for (const file of files.slice(0, room)) {
      try {
        const blob = await resizeImage(file, RESIZE)
        ready.push({ key: crypto.randomUUID(), kind, blob, url: URL.createObjectURL(blob) })
      } catch {
        // Se avisa abajo, con las demás ya sumadas.
      }
    }
    const unread = Math.min(files.length, room) - ready.length
    setError(
      unread
        ? unread === 1
          ? 'No pudimos leer una imagen. Probá con una JPG o PNG.'
          : `No pudimos leer ${unread} imágenes. Probá con JPG o PNG.`
        : files.length > room
          ? 'Cada turno admite hasta 20 fotos: sumamos las primeras.'
          : null,
    )
    if (ready.length) onAdd(ready)
    setPreparing(null)
    onPreparing(false)
  }

  return (
    <div role="group" aria-label="Fotos" className="flex flex-col gap-2">
      <div>
        <p className="font-semibold">Fotos</p>
        <p className="text-[15px] leading-snug text-gray">
          Antes y Después son para mostrar una comparación. Si no la necesitás, usá solo Cargar foto.
        </p>
      </div>
      <div className="flex flex-wrap gap-2.5">
        {photos.map((photo) => (
          <div key={photo.key} className="relative">
            <PhotoThumb kind={photo.kind} url={photo.url} />
            <button
              type="button"
              aria-label={`Quitar ${photoName(photo.kind)}`}
              onClick={() => onRemove(photo)}
              className="absolute top-0 right-0 grid size-11 cursor-pointer place-items-start justify-items-end p-1.5"
            >
              <span className="grid size-6.5 place-items-center rounded-full bg-ink/80 text-white">
                <Icon name="close" className="size-4" />
              </span>
            </button>
          </div>
        ))}
        {BUTTONS.map(({ kind, label }) => (
          <button
            key={kind}
            type="button"
            disabled={room < 1 || preparing !== null}
            aria-label={kind === 'other' ? label : `Cargar ${photoName(kind)}`}
            onClick={() => {
              kindRef.current = kind
              fileRef.current!.click()
            }}
            className="flex size-26 cursor-pointer flex-col items-start justify-between rounded-xl border border-dashed border-gray p-2 text-sm font-semibold transition-colors not-disabled:hover:bg-hover not-disabled:hover:text-on-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Icon name="camera" className="size-5.5" />
            {preparing === kind ? 'Preparando…' : label}
          </button>
        ))}
      </div>
      <input
        ref={fileRef}
        type="file"
        hidden
        multiple
        accept={IMAGE_TYPES.join()}
        onChange={(event) => {
          void pick([...(event.target.files ?? [])])
          // Para poder volver a elegir el mismo archivo.
          event.target.value = ''
        }}
      />
      {error && (
        <p role="alert" className="text-[15px] leading-snug text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
