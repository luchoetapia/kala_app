import { useState } from 'react'
import { Button } from '../../common/components/Button.tsx'
import { Icon } from '../../common/components/Icon.tsx'
import { useDialog } from '../../common/helpers/useDialog.ts'
import { PHOTO_LABELS } from './appointmentLabels.ts'
import type { Work } from './useAppointments.ts'

type Props = {
  photos: Work['photos']
  /** La que se tocó. */
  startId: string
  /** Con qué nombre se descargan, sin el tipo ni la extensión. */
  fileName: string
  onClose: () => void
}

/** Las fotos de un trabajo a pantalla completa. Se pasa de una a otra con los botones o las flechas del teclado. */
export function PhotoViewer({ photos, startId, fileName, onClose }: Props) {
  const dialogRef = useDialog()
  const shown = photos.filter(({ url }) => url)
  const [id, setId] = useState(startId)
  const index = Math.max(0, shown.findIndex((photo) => photo.id === id))
  const photo = shown[index]
  if (!photo) return null

  const label = PHOTO_LABELS[photo.kind]
  const move = (step: number) => setId(shown[(index + step + shown.length) % shown.length].id)
  const extension = new URL(photo.url!).pathname.split('.').pop()
  // `download` es de Supabase: sin eso el navegador abre la foto en vez de guardarla.
  const downloadUrl = `${photo.url}&download=${fileName}-${index + 1}-${label.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()}.${extension}`

  return (
    <dialog
      ref={dialogRef}
      aria-label={`Foto del trabajo: ${label.toLowerCase()}`}
      onClose={(event) => event.target === event.currentTarget && onClose()}
      onKeyDown={({ key }) => {
        if (shown.length < 2) return
        if (key === 'ArrowLeft') move(-1)
        if (key === 'ArrowRight') move(1)
      }}
      className="surface-ink m-0 size-full max-h-none max-w-none flex-col open:flex"
    >
      <div className="flex items-center gap-3 px-4 py-3 sm:px-6">
        <p aria-live="polite" className="min-w-0 flex-1">
          <strong className="font-semibold">{label}</strong>
          {shown.length > 1 && ` ${index + 1} de ${shown.length}`}
        </p>
        <a
          href={downloadUrl}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-current px-4 font-semibold transition-colors hover:bg-hover hover:text-on-hover"
        >
          <Icon name="download" className="size-5" />
          Descargar
        </a>
        <Button variant="ghost" size="icon" aria-label="Cerrar" onClick={onClose}>
          <Icon name="close" />
        </Button>
      </div>
      <img key={photo.id} src={photo.url!} alt={`Foto del trabajo: ${label.toLowerCase()}`} className="min-h-0 w-full flex-1 object-contain" />
      <div className="flex min-h-17 items-center justify-center gap-3 py-3">
        {shown.length > 1 && (
          <>
            <Button variant="ghost" size="icon" aria-label="Foto anterior" onClick={() => move(-1)}>
              <Icon name="chevronLeft" />
            </Button>
            <Button variant="ghost" size="icon" aria-label="Foto siguiente" onClick={() => move(1)}>
              <Icon name="chevronRight" />
            </Button>
          </>
        )}
      </div>
    </dialog>
  )
}
