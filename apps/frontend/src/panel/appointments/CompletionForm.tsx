import { MAX_PHOTOS, MAX_WORK_NOTES } from '@kala_app/shared'
import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Button } from '../../common/components/Button.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { Input } from '../../common/components/Input.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { useSubmit } from '../../common/helpers/useSubmit.ts'
import { alertService } from '../../common/services/alertService.ts'
import { useProducts } from '../stock/useStock.ts'
import { usePanel } from '../usePanel.ts'
import { clientName, failedPhotosLabel, servicesLabel, timesLabel } from './appointmentLabels.ts'
import { type Draft, draftOf, groupsFor, type Mode, type Photo, regroup, startGrouping, toWorks, usedGroups } from './completion.ts'
import { PhotosField } from './PhotosField.tsx'
import { SuppliesField } from './SuppliesField.tsx'
import { isMissingQuantity } from './supplies.ts'
import { priceText, readPrice } from './rows.ts'
import { type Appointment, useSaveAppointment } from './useAppointments.ts'

const MODES: { value: Mode; label: string; help: string }[] = [
  { value: 'together', label: 'Todo junto', help: 'Una sola nota y las mismas fotos e insumos para todo el turno.' },
  { value: 'separate', label: 'Por separado', help: 'Cada servicio lleva su nota, sus fotos y sus insumos.' },
  { value: 'combined', label: 'Combinar', help: 'Los servicios con el mismo número van juntos.' },
]

type Props = {
  /** Con sus trabajos ya cargados. */
  appointment: Appointment
  onClose: () => void
  onBack: () => void
}

/** Completa un turno, o corrige uno ya completado. */
export function CompletionForm({ appointment, onClose, onBack }: Props) {
  const { timezone } = usePanel().business
  const { complete } = useSaveAppointment()
  const { id, items, status, source } = appointment
  const isDone = status === 'completed'
  const itemIds = items.map((item) => item.id)
  const formRef = useRef<HTMLFormElement>(null)
  const [prices, setPrices] = useState(() => items.map(({ price = null }) => priceText(price)))
  const [grouping, setGrouping] = useState(() => startGrouping(itemIds, appointment.works ?? []))
  const [removedPhotoIds, setRemovedPhotoIds] = useState<string[]>([])
  const [showErrors, setShowErrors] = useState(false)
  const [isPreparing, setIsPreparing] = useState(false)
  const groups = usedGroups(grouping.groups)
  const savedSupplies = (appointment.works ?? []).flatMap((work) => work.supplies)
  const allSupplies = groups.flatMap((group) => draftOf(grouping, group).supplies)
  const products = useProducts({ page: 1, pageSize: 1, search: '', status: 'active' })
  // Los de antes de usar Cala no descuentan stock.
  const asksSupplies = source !== 'past' && (!!products.data?.total || savedSupplies.length > 0)
  const allPhotos = groups.flatMap((group) => draftOf(grouping, group).photos)

  // Libera las vistas previas al cerrar.
  const previews = useRef<string[]>([])
  useEffect(() => () => previews.current.forEach((url) => URL.revokeObjectURL(url)), [])

  // Con funciones: una foto puede terminar de prepararse después de otro cambio.
  const editDraft = (group: number, change: (draft: Draft) => Partial<Draft>) =>
    setGrouping((current) => {
      const draft = draftOf(current, group)
      return { ...current, drafts: { ...current.drafts, [group]: { ...draft, ...change(draft) } } }
    })

  function removePhoto(group: number, photo: Photo) {
    if (photo.id) setRemovedPhotoIds([...removedPhotoIds, photo.id])
    editDraft(group, ({ photos }) => ({ photos: photos.filter(({ key }) => key !== photo.key) }))
  }

  const { sending, onSubmit } = useSubmit(async () => {
    if (prices.some((price) => Number.isNaN(readPrice(price))) || allSupplies.some(isMissingQuantity)) {
      flushSync(() => setShowErrors(true))
      return formRef.current!.querySelector<HTMLElement>('[aria-invalid]')?.focus()
    }
    const failed = await complete(
      id,
      { items: itemIds.map((itemId, i) => ({ id: itemId, price: readPrice(prices[i]) })), works: toWorks(grouping, itemIds), removedPhotoIds },
      new Map(groups.map((group) => [itemIds[grouping.groups.indexOf(group)], draftOf(grouping, group).photos])),
    )
    if (failed) {
      alertService.warning(failedPhotosLabel(failed))
    } else {
      alertService.success(isDone ? 'Guardamos los cambios.' : `Completaste el turno de ${clientName(appointment)}.`)
    }
    onClose()
  })

  return (
    <Modal title={isDone ? 'Editar trabajo' : 'Completar turno'} subtitle={clientName(appointment)} size="lg" onClose={onClose}>
      <form ref={formRef} onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
        <ModalBody>
          {!isDone && <p className="text-muted">Todo es opcional: podés completarlo ahora y sumar las fotos después.</p>}
          <section className="flex flex-col gap-3 border-t border-divider pt-5">
            <Heading as="h3" size="sm">
              Precio final
            </Heading>
            {items.map((item, i) => (
              <div key={item.id} className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <p className="text-[17px] font-semibold wrap-anywhere">{item.serviceName}</p>
                  <p className="text-gray">
                    {item.professionalName}
                    {/* De uno de antes no se sabe la hora. */}
                    {source !== 'past' && `, de ${timesLabel(item, timezone)}`}
                  </p>
                </div>
                <div className="w-37.5 flex-none">
                  <Input
                    compact
                    label={`Precio final de ${item.serviceName}`}
                    start="$"
                    placeholder="A definir"
                    inputMode="decimal"
                    autoComplete="off"
                    value={prices[i]}
                    onChange={(event) => setPrices(prices.map((price, j) => (j === i ? event.target.value : price)))}
                    error={showErrors && Number.isNaN(readPrice(prices[i])) ? 'Poné un precio, como 15.000.' : undefined}
                  />
                </div>
              </div>
            ))}
            {showErrors && prices.some((price) => Number.isNaN(readPrice(price))) && (
              <p className="text-[15px] leading-snug text-danger">Revisá los precios marcados. Escribilos como 15.000.</p>
            )}
          </section>

          {items.length > 1 && (
            <section className="flex flex-col gap-3 border-t border-divider pt-5">
              <div>
                <Heading as="h3" size="sm">
                  Notas y fotos
                </Heading>
                <p className="text-muted">{MODES.find(({ value }) => value === grouping.mode)!.help}</p>
              </div>
              <div role="group" aria-label="Cómo cargar el trabajo" className="flex flex-wrap gap-2">
                {MODES.filter(({ value }) => value !== 'combined' || items.length > 2).map(({ value, label }) => (
                  <Button
                    key={value}
                    variant={grouping.mode === value ? 'selected' : 'outline'}
                    size="sm"
                    aria-pressed={grouping.mode === value}
                    disabled={isPreparing}
                    onClick={() => value !== grouping.mode && setGrouping(regroup(grouping, groupsFor(value, items.length), value))}
                  >
                    {label}
                  </Button>
                ))}
              </div>
              {grouping.mode === 'combined' && (
                <ul className="surface-mist rounded-[14px] px-4">
                  {items.map((item, i) => (
                    <li
                      key={item.id}
                      className="flex min-h-15 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 not-first:border-t not-first:border-divider"
                    >
                      <span className="font-semibold wrap-anywhere">{item.serviceName}</span>
                      <span role="group" aria-label={`Trabajo de ${item.serviceName}`} className="flex flex-wrap gap-1.5">
                        {items.map((_, group) => (
                          <Button
                            key={group}
                            variant={grouping.groups[i] === group ? 'selected' : 'outline'}
                            size="icon"
                            aria-label={`Trabajo ${group + 1}`}
                            aria-pressed={grouping.groups[i] === group}
                            disabled={isPreparing}
                            onClick={() =>
                              setGrouping(regroup(grouping, grouping.groups.map((other, j) => (j === i ? group : other)), 'combined'))
                            }
                          >
                            {group + 1}
                          </Button>
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {groups.map((group) => {
            const { notes, photos } = draftOf(grouping, group)
            const isOnly = groups.length === 1
            return (
              <section
                key={group}
                aria-label={isOnly ? 'Trabajo' : undefined}
                className={`flex flex-col gap-4.5 ${isOnly && items.length > 1 ? '' : 'border-t border-divider pt-5'}`}
              >
                {!isOnly && (
                  <Heading as="h3" size="sm">
                    {servicesLabel(items.filter((_, i) => grouping.groups[i] === group).map((item) => item.serviceName))}
                  </Heading>
                )}
                <Input
                  label="Notas"
                  multiline
                  rows={4}
                  maxLength={MAX_WORK_NOTES}
                  placeholder="Qué se hizo, colores, lo que quieras recordar"
                  value={notes}
                  onChange={(event) => editDraft(group, () => ({ notes: event.target.value }))}
                />
                <PhotosField
                  photos={photos}
                  room={MAX_PHOTOS - allPhotos.length}
                  onAdd={(added) => {
                    previews.current.push(...added.flatMap(({ url }) => url ?? []))
                    editDraft(group, (draft) => ({ photos: [...draft.photos, ...added] }))
                  }}
                  onRemove={(photo) => removePhoto(group, photo)}
                  onPreparing={setIsPreparing}
                />
                {asksSupplies && (
                  <SuppliesField
                    supplies={draftOf(grouping, group).supplies}
                    onChange={(supplies) => editDraft(group, () => ({ supplies }))}
                    all={allSupplies}
                    saved={savedSupplies}
                    showErrors={showErrors}
                  />
                )}
              </section>
            )
          })}
        </ModalBody>
        <ModalFooter>
          <Button variant="subtle" onClick={onBack}>
            Volver
          </Button>
          <Button type="submit" disabled={sending || isPreparing}>
            {sending ? 'Guardando…' : isDone ? 'Guardar cambios' : 'Completar turno'}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  )
}
