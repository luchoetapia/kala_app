import { LOSS_REASONS, type LossReason, lossSchema, type ProductView } from '@kala_app/shared'
import { useState } from 'react'
import { Button } from '../../common/components/Button.tsx'
import { Choices } from '../../common/components/Choices.tsx'
import { Input } from '../../common/components/Input.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { parseMoney } from '../../common/helpers/format.ts'
import { useFieldErrors } from '../../common/helpers/useFieldErrors.ts'
import { useSubmit } from '../../common/helpers/useSubmit.ts'
import { ProductSelect } from './ProductSelect.tsx'
import { REASON_LABELS } from './stockLabels.ts'
import { useSaveProduct } from './useStock.ts'

const reasons = LOSS_REASONS.map((value) => ({ value, label: REASON_LABELS[value] }))
const states = [
  { value: 'new', label: 'Nuevo' },
  { value: 'open', label: 'Empezado' },
]

type Props = {
  /** Sin esto, primero hay que elegirlo. */
  product?: ProductView
  onClose: () => void
  onDone: () => void
}

export function LossForm({ product: given, onClose, onDone }: Props) {
  const { lose } = useSaveProduct()
  const [product, setProduct] = useState(given ?? null)
  const [reason, setReason] = useState<LossReason>('broken')
  const [state, setState] = useState('new')
  const isContainer = product?.tracking !== 'amount'
  const { error, clearError, showErrors, formProps } = useFieldErrors({
    productId: 'Elegí qué insumo se perdió.',
    quantity: isContainer ? 'Poné un número entero, como 1.' : 'Poné un número, como 60.',
  })

  const { sending, onSubmit } = useSubmit(async (fields) => {
    const result = lossSchema(product?.tracking ?? 'container').safeParse({
      reason,
      isOpen: isContainer && state === 'open',
      quantity: parseMoney(fields.quantity),
      note: fields.note.trim() || null,
    })
    if (!product || !result.success) {
      return showErrors([...(product ? [] : [{ path: ['productId'] }]), ...(result.error?.issues ?? [])])
    }
    await lose(product, result.data)
    onDone()
  })

  return (
    <Modal title="Cargar pérdida" subtitle={given?.name} onClose={onClose}>
      <form {...formProps} onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
        <ModalBody>
          {!given && (
            <ProductSelect
              value={product}
              onChange={(next) => {
                setProduct(next)
                clearError('productId')
              }}
              error={error('productId')}
            />
          )}
          <Choices label="¿Qué pasó?" options={reasons} value={reason} onChange={setReason} />
          {isContainer && <Choices label="¿Cómo estaba?" options={states} value={state} onChange={setState} />}
          <Input
            label={isContainer ? '¿Cuántos?' : `¿Cuánto? (${product!.unit})`}
            name="quantity"
            defaultValue={isContainer ? '1' : ''}
            key={product?.tracking}
            inputMode={isContainer ? 'numeric' : 'decimal'}
            autoComplete="off"
            error={error('quantity')}
            className="max-w-50"
          />
          <Input label="Nota" optional name="note" placeholder="Se cayó del estante" maxLength={200} autoComplete="off" />
          <p className="text-gray">No se suma a tus gastos: ya lo pagaste cuando lo compraste.</p>
        </ModalBody>
        <ModalFooter>
          <Button variant="subtle" onClick={given ? onDone : onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={sending}>
            {sending ? 'Guardando…' : 'Guardar pérdida'}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  )
}
