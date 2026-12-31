import { Card } from '../../common/components/Card.tsx'
import { formatDate } from '../../common/helpers/format.ts'
import { clientName, photoTag, servicesLabel } from '../appointments/appointmentLabels.ts'
import { usePanel } from '../usePanel.ts'
import type { CompletedWork } from './useWorks.ts'
import { chargedLabel, coverPhotos, teamLabel } from './workLabels.ts'

const tag = 'absolute rounded-md bg-ink/80 px-1.5 text-sm font-semibold text-white'

/** Un trabajo en la galería: con fotos se ven las fotos; sin fotos, lo que se anotó. */
export function WorkCard({ work, onOpen }: { work: CompletedWork; onOpen: () => void }) {
  const { timezone, role } = usePanel().business
  const { notes, items, photos } = work
  const cover = coverPhotos(photos)
  const extra = photos.length - cover.length
  const charged = chargedLabel(work)
  const date = formatDate(new Date(work.startAt), timezone, 'yearless')

  return (
    <Card
      surface="outline"
      padding="none"
      interactive
      className="h-full has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-edge"
    >
      <button type="button" onClick={onOpen} className="flex size-full cursor-pointer flex-col text-left outline-none">
        <span className="relative flex aspect-4/3 w-full flex-none gap-0.5 bg-mist">
          {cover.map(({ id, kind, url }) => (
            <span key={id} className="relative min-w-0 flex-1">
              {url ? (
                <img src={url} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
              ) : (
                <span className="absolute inset-0 grid place-items-center px-2 text-center text-sm text-gray">No se pudo cargar</span>
              )}
              {photoTag(kind) && <span className={`${tag} bottom-2 left-2`}>{photoTag(kind)}</span>}
            </span>
          ))}
          {extra > 0 && (
            <span className={`${tag} top-2 right-2`}>
              +{extra}
              <span className="sr-only"> {extra === 1 ? 'foto' : 'fotos'}</span>
            </span>
          )}
          {!cover.length && (
            <span className="p-3 sm:p-4">
              <span className={`line-clamp-4 whitespace-pre-line wrap-anywhere sm:line-clamp-5 ${notes ? 'text-muted' : 'text-gray'}`}>
                {notes ?? 'Sin notas ni fotos'}
              </span>
            </span>
          )}
        </span>
        <span className="flex w-full min-w-0 flex-col px-3 pt-2.5 pb-3 sm:px-4 sm:pt-3 sm:pb-4">
          <span className="flex flex-wrap justify-between gap-x-3 text-[17px] font-semibold">
            <span className="min-w-0 wrap-anywhere">{clientName(work)}</span>
            {charged && <span className="tabular-nums">{charged}</span>}
          </span>
          <span className="wrap-anywhere">{servicesLabel(items.map(({ serviceName }) => serviceName))}</span>
          <span className="text-gray">
            {date}
            {role === 'owner' && ` · ${teamLabel(items)}`}
          </span>
        </span>
      </button>
    </Card>
  )
}
