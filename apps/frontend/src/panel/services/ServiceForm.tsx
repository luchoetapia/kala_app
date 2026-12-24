import { serviceSchema } from '@kala_app/shared'
import { type FormEvent, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Button } from '../../common/components/Button.tsx'
import { Checkbox } from '../../common/components/Checkbox.tsx'
import { Input } from '../../common/components/Input.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { formatDuration, formatMoney, parseMoney } from '../../common/helpers/format.ts'
import { useSubmit } from '../../common/helpers/useSubmit.ts'
import { usePanel } from '../usePanel.ts'
import { type Service, useCategories, useSaveService } from './useServices.ts'

const MESSAGES: Record<string, string> = {
  name: 'Escribí el nombre del servicio.',
  durationMinutes: 'Poné los minutos, entre 1 y 1440.',
  price: 'Poné un precio o marcá “A presupuestar”.',
}

/** Con `service` lo edita; sin él, crea uno. */
export function ServiceForm({ service, onClose }: { service?: Service; onClose: () => void }) {
  const { access } = usePanel().active
  const { data: categories = [] } = useCategories()
  const { create, update } = useSaveService()
  const formRef = useRef<HTMLFormElement>(null)
  const [minutes, setMinutes] = useState(service ? `${service.durationMinutes}` : '')
  const [toQuote, setToQuote] = useState(service?.price === null)
  const [invalid, setInvalid] = useState<PropertyKey[]>([])

  const error = (field: string) => (invalid.includes(field) ? MESSAGES[field] : undefined)

  // Un error se borra al corregir su campo, sin esperar a guardar de nuevo.
  function onChange({ target }: FormEvent<HTMLFormElement>) {
    if (target instanceof HTMLInputElement) setInvalid(invalid.filter((field) => field !== target.name))
  }

  const { sending, onSubmit } = useSubmit(async (fields) => {
    const result = serviceSchema.safeParse({
      name: fields.name,
      description: fields.description.trim() || null,
      category: fields.category.trim() || null,
      durationMinutes: Number(minutes),
      price: toQuote ? null : parseMoney(fields.price),
      isActive: 'isActive' in fields,
      // Sin reservas online no se pregunta: queda como estaba.
      isBookableOnline: access.features.includes('online_booking')
        ? 'isBookableOnline' in fields
        : (service?.isBookableOnline ?? false),
    })
    if (!result.success) {
      flushSync(() => setInvalid(result.error.issues.map(({ path }) => path[0])))
      formRef.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus()
      return
    }

    if (service) await update(service.id, result.data, 'Guardamos los cambios.')
    else await create(result.data)
    onClose()
  })

  return (
    <Modal title={service ? 'Editar servicio' : 'Nuevo servicio'} onClose={onClose}>
      <form ref={formRef} onSubmit={onSubmit} onChange={onChange} noValidate className="flex min-h-0 flex-1 flex-col">
        <ModalBody>
          <Input label="Nombre" name="name" defaultValue={service?.name} maxLength={80} error={error('name')} />
          <Input
            label="Descripción"
            optional
            multiline
            name="description"
            defaultValue={service?.description ?? ''}
            maxLength={500}
          />
          <Input
            label="Categoría"
            optional
            name="category"
            defaultValue={service?.category ?? ''}
            maxLength={60}
            autoComplete="off"
            suggestions={categories}
            help={categories.length ? 'Elegí una que ya uses o escribí una nueva.' : 'Sirve para agrupar, por ejemplo Color o Corte.'}
          />
          <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
            <Input
              label="Duración en minutos"
              name="durationMinutes"
              value={minutes}
              onChange={(event) => setMinutes(event.target.value.trim())}
              inputMode="numeric"
              autoComplete="off"
              error={error('durationMinutes')}
              help={/^\d+$/.test(minutes) && Number(minutes) >= 60 ? `Son ${formatDuration(Number(minutes))}.` : 'Por ejemplo, 90.'}
            />
            <div className="flex flex-col gap-2">
              <Input
                label="Precio"
                name="price"
                start="$"
                defaultValue={service?.price == null ? '' : formatMoney(service.price).replace('$', '')}
                inputMode="decimal"
                autoComplete="off"
                disabled={toQuote}
                error={toQuote ? undefined : error('price')}
              />
              <Checkbox checked={toQuote} onChange={(event) => setToQuote(event.target.checked)}>
                A presupuestar
              </Checkbox>
            </div>
          </div>
          <Checkbox
            boxed
            name="isActive"
            defaultChecked={service?.isActive ?? true}
            description="Se puede elegir al cargar un turno."
          >
            Activo
          </Checkbox>
          {access.features.includes('online_booking') && (
            <Checkbox
              boxed
              name="isBookableOnline"
              defaultChecked={service?.isBookableOnline}
              description="Tus clientas lo ven en tu página de reservas."
            >
              Se reserva online
            </Checkbox>
          )}
        </ModalBody>
        <ModalFooter>
          <Button variant="subtle" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={sending}>
            {sending ? 'Guardando…' : service ? 'Guardar cambios' : 'Crear servicio'}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  )
}
