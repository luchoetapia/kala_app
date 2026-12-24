import { Button } from '../../common/components/Button.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { formatDuration } from '../../common/helpers/format.ts'
import { useSubmit } from '../../common/helpers/useSubmit.ts'
import { usePanel } from '../usePanel.ts'
import { priceLabel } from './priceLabel.ts'
import { type Service, useSaveService, useService } from './useServices.ts'

type Props = {
  service: Service
  onClose: () => void
  /** Sin esto la ficha es solo para mirar. */
  onEdit?: (service: Service) => void
}

export function ServiceDetail({ service: listed, onClose, onEdit }: Props) {
  const { access } = usePanel().active
  const { data: service = listed } = useService(listed)
  const { update } = useSaveService()
  const { id, name, description, category, durationMinutes, price, isActive, isBookableOnline } = service

  const { sending, onSubmit } = useSubmit(() =>
    update(id, { isActive: !isActive }, isActive ? `${name} quedó inactivo.` : `${name} ya está activo.`),
  )

  const facts = [
    ['Precio', priceLabel(price)],
    ['Duración', formatDuration(durationMinutes)],
    ['Estado', isActive ? 'Activo' : 'Inactivo'],
    ...(access.features.includes('online_booking') ? [['Se reserva online', isBookableOnline ? 'Sí' : 'No']] : []),
  ]

  return (
    <Modal title={name} brand subtitle={category ?? 'Sin categoría'} onClose={onClose}>
      <ModalBody>
        <p className="text-[17px] whitespace-pre-line wrap-anywhere text-muted">{description ?? 'Sin descripción.'}</p>
        <dl>
          {facts.map(([label, value]) => (
            <div key={label} className="flex items-baseline justify-between gap-5 border-t border-divider py-3.5">
              <dt className="text-muted">{label}</dt>
              <dd className="text-right text-lg font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </ModalBody>
      {onEdit && (
        <ModalFooter>
          <form onSubmit={onSubmit}>
            <Button type="submit" variant="subtle" disabled={sending}>
              {isActive ? 'Desactivar' : 'Activar'}
            </Button>
          </form>
          <Button onClick={() => onEdit(service)}>Editar</Button>
        </ModalFooter>
      )}
    </Modal>
  )
}
