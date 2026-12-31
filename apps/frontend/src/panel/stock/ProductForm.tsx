import { createProductSchema, type ProductTracking, type ProductView, UNITS, updateProductSchema } from '@kala_app/shared'
import { useState } from 'react'
import { Button } from '../../common/components/Button.tsx'
import { Checkbox } from '../../common/components/Checkbox.tsx'
import { ConfirmModal } from '../../common/components/ConfirmModal.tsx'
import { Input } from '../../common/components/Input.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { Select } from '../../common/components/Select.tsx'
import { formatNumber, parseMoney } from '../../common/helpers/format.ts'
import { useFieldErrors } from '../../common/helpers/useFieldErrors.ts'
import { useSubmit } from '../../common/helpers/useSubmit.ts'
import { UNIT_NAMES } from './stockLabels.ts'
import { useSaveProduct } from './useStock.ts'

const WHOLE = 'Poné un número entero, como 2.'
const MESSAGES = (tracking: ProductTracking) => ({
  name: 'Escribí el nombre del insumo.',
  unit: 'Escribí en qué lo medís, como pares.',
  quantity: tracking === 'container' ? WHOLE : 'Poné un número, como 1.500.',
  openQuantity: WHOLE,
  stockMin: tracking === 'container' ? WHOLE : 'Poné un número, como 250.',
})

const OTHER = 'other'
const unitOptions = [...UNITS.map((value) => ({ value: value as string, label: UNIT_NAMES[value] })), { value: OTHER, label: 'Otra' }]

const FORMS: { value: ProductTracking; label: string; description: string }[] = [
  {
    value: 'amount',
    label: 'Por cantidad',
    description: 'Para lo que contás o medís: unidades, gramos, mililitros, litros.',
  },
  {
    value: 'container',
    label: 'Un envase alcanza para varios trabajos',
    description:
      'Para insumos en los que es difícil calcular cuánto se usó, como esmaltes, tintura de pelo o tinta de tatuaje. Se cuentan los nuevos y los empezados.',
  },
]

/** Sin escribir nada es 0. */
const parseCount = (text: string) => (text.trim() ? parseMoney(text) : 0)
const parseMin = (text: string) => (text.trim() ? parseMoney(text) : null)

type Props = {
  /** Con esto lo edita; sin él, crea uno. */
  product?: ProductView
  /** Para uno nuevo que ya se empezó a escribir en otro lado. */
  name?: string
  onClose: () => void
  onSaved: (product: ProductView) => void
}

export function ProductForm({ product, name = '', onClose, onSaved }: Props) {
  const { create, update, remove } = useSaveProduct()
  const [tracking, setTracking] = useState<ProductTracking>(product?.tracking ?? 'amount')
  const [unit, setUnit] = useState<string>(UNITS[0])
  const [isDeleting, setIsDeleting] = useState(false)
  const { error, showErrors, formProps } = useFieldErrors(MESSAGES(tracking))
  const isContainer = tracking === 'container'

  const { sending, onSubmit } = useSubmit(async (fields) => {
    const stockMin = parseMin(fields.stockMin)
    if (product) {
      const result = updateProductSchema(tracking).safeParse({ name: fields.name, stockMin, isActive: 'isActive' in fields })
      if (!result.success) return showErrors(result.error.issues)
      return onSaved(await update(product.id, result.data))
    }
    const result = createProductSchema.safeParse({
      tracking,
      name: fields.name,
      stockMin,
      quantity: parseCount(fields.quantity),
      ...(isContainer
        ? { openQuantity: parseCount(fields.openQuantity) }
        : { unit: unit === OTHER ? fields.unit : unit }),
    })
    if (!result.success) return showErrors(result.error.issues)
    onSaved(await create(result.data))
  })

  if (product && isDeleting) {
    return (
      <ConfirmModal
        title={`¿Borrar ${product.name}?`}
        action="Borrar insumo"
        sendingLabel="Borrando…"
        onConfirm={async () => {
          await remove(product)
          onClose()
        }}
        onClose={onClose}
        onBack={() => setIsDeleting(false)}
      >
        Todavía no tiene compras ni otros movimientos. Sirve si lo cargaste mal.
      </ConfirmModal>
    )
  }

  const number = { inputMode: isContainer ? 'numeric' : 'decimal', autoComplete: 'off' } as const

  return (
    <Modal title={product ? 'Editar insumo' : 'Nuevo insumo'} onClose={onClose}>
      <form {...formProps} onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
        <ModalBody>
          <Input
            label="Nombre"
            name="name"
            defaultValue={product?.name ?? name}
            placeholder="Tintura 7.4, tinta negra, guantes"
            maxLength={80}
            autoComplete="off"
            error={error('name')}
          />
          {!product && (
            <>
              <fieldset>
                <legend className="mb-2 font-semibold">¿Cómo lo contás?</legend>
                <div className="flex flex-col gap-2.5">
                  {FORMS.map(({ value, label, description }) => (
                    <Checkbox
                      key={value}
                      radio
                      boxed
                      name="tracking"
                      checked={value === tracking}
                      onChange={() => setTracking(value)}
                      description={description}
                    >
                      {label}
                    </Checkbox>
                  ))}
                </div>
              </fieldset>
              {isContainer ? (
                <fieldset>
                  <legend className="mb-2 text-[17px] font-semibold">Lo que ya tenés</legend>
                  <div className="grid grid-cols-2 items-start gap-4">
                    <Input key="new" label="Nuevos" name="quantity" placeholder="0" error={error('quantity')} {...number} />
                    <Input label="Empezados" name="openQuantity" placeholder="0" error={error('openQuantity')} {...number} />
                  </div>
                </fieldset>
              ) : (
                <div className="grid grid-cols-2 items-start gap-x-4 gap-y-5">
                  <Select label="Unidad" options={unitOptions} value={unit} onChange={setUnit} />
                  {unit === OTHER && (
                    <Input label="¿En qué lo medís?" name="unit" placeholder="pares" maxLength={20} autoComplete="off" error={error('unit')} />
                  )}
                  <Input key="amount" label="Lo que ya tenés" name="quantity" placeholder="0" error={error('quantity')} {...number} />
                </div>
              )}
            </>
          )}
          <Input
            label="Avisarme cuando queden"
            optional
            name="stockMin"
            defaultValue={product?.stockMin == null ? '' : formatNumber(product.stockMin)}
            help={isContainer ? 'Cuenta solo los que están sin abrir.' : undefined}
            error={error('stockMin')}
            className="sm:max-w-70"
            {...number}
          />
          {product && (
            <Checkbox boxed name="isActive" defaultChecked={product.isActive} description="Se puede comprar y usar en los trabajos.">
              Activo
            </Checkbox>
          )}
          {product?.canDelete && (
            <div className="text-danger">
              <Button variant="text" size="sm" onClick={() => setIsDeleting(true)}>
                Borrar insumo
              </Button>
            </div>
          )}
        </ModalBody>
        <ModalFooter>
          <Button variant="subtle" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={sending}>
            {sending ? 'Guardando…' : product ? 'Guardar cambios' : 'Crear insumo'}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  )
}
