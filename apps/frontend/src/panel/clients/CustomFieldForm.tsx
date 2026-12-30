import { customFieldSchema, FIELD_TYPES, type FieldType, hasOptions } from '@kala_app/shared'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { Button } from '../../common/components/Button.tsx'
import { Checkbox } from '../../common/components/Checkbox.tsx'
import { Icon } from '../../common/components/Icon.tsx'
import { Input } from '../../common/components/Input.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { Select } from '../../common/components/Select.tsx'
import { useFieldErrors } from '../../common/helpers/useFieldErrors.ts'
import { useSubmit } from '../../common/helpers/useSubmit.ts'
import { FIELD_TYPE_LABELS } from './fieldTypes.ts'
import { type CustomField, useFieldUsage, useSaveCustomField } from './useCustomFields.ts'

const MESSAGES = {
  label: 'Escribí cómo se llama el campo.',
  options: 'Cargá al menos dos opciones, y no dejes vacía una que ya se usa.',
}

const typeOptions = FIELD_TYPES.map((value) => ({ value, label: FIELD_TYPE_LABELS[value].label }))
const newOption = () => ({ id: crypto.randomUUID(), label: '' })

type Props = {
  /** Sin esto, crea uno. */
  field?: CustomField
  onClose: () => void
  /** A la lista de campos. */
  onBack: () => void
}

export function CustomFieldForm({ field, onClose, onBack }: Props) {
  const { create, update, remove } = useSaveCustomField()
  const { data: usage } = useFieldUsage(field?.id)
  const { error, showErrors, formProps } = useFieldErrors(MESSAGES)
  const [type, setType] = useState<FieldType>(field?.type ?? 'text')
  const [options, setOptions] = useState(() => (field?.options.length ? field.options : [newOption(), newOption()]))

  const isUsed = usage?.isUsed ?? false
  const isUsedOption = (id: string) => usage?.usedOptionIds.includes(id) ?? false

  const { sending, onSubmit } = useSubmit(async (fields) => {
    const result = customFieldSchema.safeParse({
      label: fields.label,
      type,
      options: hasOptions(type) ? options.filter(({ id, label }) => label.trim() || isUsedOption(id)) : [],
      unit: (type === 'number' && fields.unit.trim()) || null,
      isSensitive: 'isSensitive' in fields,
      isActive: field?.isActive ?? true,
    })
    if (!result.success) return showErrors(result.error.issues)

    if (field) await update(field.id, result.data, 'Guardamos los cambios.')
    else await create(result.data)
    onBack()
  })

  const removal = useMutation({
    mutationFn: async (saved: CustomField) => {
      const { id, label, isActive } = saved
      if (isActive && !isUsed) return remove(saved)
      const message = isActive
        ? `${label} ya no aparece en la ficha. Los datos cargados se conservan.`
        : `${label} vuelve a aparecer en la ficha.`
      await update(id, { isActive: !isActive }, message)
    },
    onSuccess: onBack,
  })

  return (
    <Modal title={field ? 'Editar campo' : 'Nuevo campo'} size="lg" onClose={onClose}>
      <form {...formProps} onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
        <ModalBody>
          <Input
            label="Nombre del campo"
            name="label"
            defaultValue={field?.label}
            maxLength={60}
            autoComplete="off"
            error={error('label')}
          />
          <div className={`grid gap-x-4 gap-y-5 ${type === 'number' ? 'sm:grid-cols-2' : ''}`}>
            <Select
              label="Tipo de dato"
              options={typeOptions}
              value={type}
              onChange={(event) => setType(event.target.value as FieldType)}
              // Hasta saber si se usa, no se puede cambiar.
              disabled={!!field && usage?.isUsed !== false}
              help={isUsed ? 'No se puede cambiar porque ya hay clientes con este dato.' : FIELD_TYPE_LABELS[type].help}
            />
            {type === 'number' && (
              <Input
                label="Unidad"
                optional
                name="unit"
                defaultValue={field?.unit ?? ''}
                maxLength={10}
                placeholder="mm, cm, kg"
                autoComplete="off"
              />
            )}
          </div>
          {hasOptions(type) && (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 font-semibold">Opciones</legend>
              {options.map((option, i) => (
                <div key={option.id} className="flex items-center gap-1">
                  <Input
                    compact
                    label={`Opción ${i + 1}`}
                    name="options"
                    value={option.label}
                    onChange={(event) =>
                      setOptions(options.map((other) => (other === option ? { ...option, label: event.target.value } : other)))
                    }
                    maxLength={60}
                    autoComplete="off"
                    error={error('options')}
                    className="flex-1"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Quitar ${option.label || `la opción ${i + 1}`}`}
                    disabled={isUsedOption(option.id)}
                    onClick={() => setOptions(options.filter((other) => other !== option))}
                  >
                    <Icon name="close" className="size-5.5" />
                  </Button>
                </div>
              ))}
              {error('options') && <p className="text-[15px] text-danger">{error('options')}</p>}
              {!!usage?.usedOptionIds.length && (
                <p className="text-[15px] leading-snug text-gray">
                  Las opciones que ya usa algún cliente se pueden renombrar, pero no quitar.
                </p>
              )}
              <Button
                variant="subtle"
                size="sm"
                disabled={options.length >= 30}
                onClick={() => setOptions([...options, newOption()])}
                className="self-start"
              >
                Agregar opción
              </Button>
            </fieldset>
          )}
          <Checkbox
            boxed
            name="isSensitive"
            defaultChecked={field?.isSensitive}
            description="Marcalo para datos de salud, como alergias. No se comparte con la IA."
          >
            Es un dato sensible
          </Checkbox>
        </ModalBody>
        <ModalFooter>
          {field && usage && (
            <Button
              variant="subtle"
              disabled={removal.isPending}
              onClick={() => removal.mutate(field)}
              className="mr-auto"
            >
              {!field.isActive ? 'Activar' : isUsed ? 'Desactivar' : 'Borrar'}
            </Button>
          )}
          <Button variant="subtle" onClick={onBack}>
            Volver
          </Button>
          <Button type="submit" disabled={sending}>
            {sending ? 'Guardando…' : field ? 'Guardar cambios' : 'Agregar campo'}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  )
}
