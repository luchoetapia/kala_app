import { useMutation } from '@tanstack/react-query'
import { Badge } from '../../common/components/Badge.tsx'
import { Button } from '../../common/components/Button.tsx'
import { Icon } from '../../common/components/Icon.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { LoadState } from '../components/LoadState.tsx'
import { FIELD_TYPE_LABELS } from './fieldTypes.ts'
import { type CustomField, useCustomFields, useSaveCustomField } from './useCustomFields.ts'

type Props = {
  onClose: () => void
  /** Sin campo, agrega uno. */
  onEdit: (field?: CustomField) => void
}

export function CustomFieldsModal({ onClose, onEdit }: Props) {
  const { data, isError, refetch } = useCustomFields()
  const { mutate, isPending, variables } = useMutation({ mutationFn: useSaveCustomField().order })
  // Mientras se guarda ya se ve en su lugar nuevo.
  const fields = isPending ? variables.flatMap((id) => data?.find((field) => field.id === id) ?? []) : data

  function move(from: number, to: number) {
    if (!fields || isPending) return
    const ids = fields.map(({ id }) => id)
    ids.splice(to, 0, ...ids.splice(from, 1))
    mutate(ids)
  }

  return (
    <Modal title="Personalizar ficha" size="lg" onClose={onClose}>
      <ModalBody>
        <p className="text-muted">Son los datos propios de tu negocio. Aparecen en la ficha de cada cliente, en este orden.</p>
        {!fields && <LoadState failed={isError} message="No pudimos cargar los campos." onRetry={refetch} />}
        {fields?.length === 0 && (
          <p className="surface-mist rounded-[14px] p-4.5">
            Todavía no hay ninguno. Por ejemplo: alergias, Instagram o cómo te conoció.
          </p>
        )}
        {!!fields?.length && (
          <ul>
            {fields.map((field, i) => (
              <li key={field.id} className="flex items-center gap-0.5 border-t border-divider py-3">
                <div className="min-w-0 flex-1 pr-2 wrap-anywhere">
                  <p className={`font-semibold ${field.isActive ? '' : 'text-gray'}`}>{field.label}</p>
                  <p className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-gray">
                    {FIELD_TYPE_LABELS[field.type].label}
                    {field.unit && `, en ${field.unit}`}
                    {field.isSensitive && <Badge>Sensible</Badge>}
                    {!field.isActive && <Badge>Inactivo</Badge>}
                  </p>
                </div>
                <Button variant="ghost" size="icon" aria-label={`Subir ${field.label}`} disabled={i === 0} onClick={() => move(i, i - 1)}>
                  <Icon name="arrowUp" className="size-5.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Bajar ${field.label}`}
                  disabled={i === fields.length - 1}
                  onClick={() => move(i, i + 1)}
                >
                  <Icon name="arrowDown" className="size-5.5" />
                </Button>
                <Button variant="ghost" size="icon" aria-label={`Editar ${field.label}`} onClick={() => onEdit(field)}>
                  <Icon name="edit" className="size-5.5" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </ModalBody>
      <ModalFooter>
        <Button variant="subtle" onClick={onClose}>
          Listo
        </Button>
        <Button onClick={() => onEdit()}>Agregar campo</Button>
      </ModalFooter>
    </Modal>
  )
}
