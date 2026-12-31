import { countProductSchema, type ProductView } from '@kala_app/shared'
import { Button } from '../../common/components/Button.tsx'
import { Input } from '../../common/components/Input.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { formatNumber, parseMoney } from '../../common/helpers/format.ts'
import { useFieldErrors } from '../../common/helpers/useFieldErrors.ts'
import { useSubmit } from '../../common/helpers/useSubmit.ts'
import { useSaveProduct } from './useStock.ts'

const MESSAGES = {
  container: { quantity: 'Poné un número entero, como 2.', openQuantity: 'Poné un número entero, como 2.' },
  amount: { quantity: 'Poné un número, como 1.500.' },
}

type Props = {
  product: ProductView
  onClose: () => void
  onDone: () => void
}

export function CountForm({ product, onClose, onDone }: Props) {
  const { count } = useSaveProduct()
  const isContainer = product.tracking === 'container'
  const { error, showErrors, formProps } = useFieldErrors(MESSAGES[product.tracking])

  const { sending, onSubmit } = useSubmit(async (fields) => {
    const result = countProductSchema(product.tracking).safeParse({
      quantity: parseMoney(fields.quantity),
      openQuantity: isContainer ? parseMoney(fields.openQuantity) : 0,
    })
    if (!result.success) return showErrors(result.error.issues)
    await count(product, result.data)
    onDone()
  })

  // Un negativo no es algo que se pueda contar.
  const start = (value: number) => formatNumber(Math.max(0, value))

  return (
    <Modal title="Corregir stock" subtitle={product.name} onClose={onClose}>
      <form {...formProps} onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
        <ModalBody>
          <p className="text-[17px] text-muted">Contá lo que hay y ponelo acá. La diferencia queda anotada en los movimientos.</p>
          <div className="grid grid-cols-2 items-start gap-4">
            <Input
              label={isContainer ? 'Nuevos' : `Cantidad (${product.unit})`}
              name="quantity"
              defaultValue={start(product.stock)}
              inputMode={isContainer ? 'numeric' : 'decimal'}
              autoComplete="off"
              error={error('quantity')}
            />
            {isContainer && (
              <Input
                label="Empezados"
                name="openQuantity"
                defaultValue={start(product.openCount)}
                inputMode="numeric"
                autoComplete="off"
                error={error('openQuantity')}
              />
            )}
          </div>
        </ModalBody>
        <ModalFooter>
          <Button variant="subtle" onClick={onDone}>
            Cancelar
          </Button>
          <Button type="submit" disabled={sending}>
            {sending ? 'Guardando…' : 'Guardar'}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  )
}
