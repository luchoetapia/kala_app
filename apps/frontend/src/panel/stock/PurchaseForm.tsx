import { createPurchaseSchema, type ExpenseView, type PaymentMethod, type ProductView } from '@kala_app/shared'
import { type MouseEvent, useRef, useState } from 'react'
import { Button } from '../../common/components/Button.tsx'
import { Checkbox } from '../../common/components/Checkbox.tsx'
import { Combobox } from '../../common/components/Combobox.tsx'
import { DateInput } from '../../common/components/DateInput.tsx'
import { Input } from '../../common/components/Input.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { formatMoney, formatNumber, parseMoney } from '../../common/helpers/format.ts'
import { matches } from '../../common/helpers/options.ts'
import { useFieldErrors } from '../../common/helpers/useFieldErrors.ts'
import { useSubmit } from '../../common/helpers/useSubmit.ts'
import { MethodField } from '../expenses/MethodField.tsx'
import { useToday } from '../useNow.ts'
import { ProductForm } from './ProductForm.tsx'
import { ProductSelect } from './ProductSelect.tsx'
import { boughtLabel, costLabel } from './stockLabels.ts'
import { useProductById, useSavePurchase, useSuppliers } from './useStock.ts'

const MESSAGES = (isContainer: boolean) => ({
  productId: 'Elegí qué compraste.',
  quantity: isContainer ? 'Poné un número entero, como 4.' : 'Poné un número, como 1.500.',
  totalCost: 'Poné lo que pagaste, como 34.000.',
  purchasedOn: 'Poné una fecha que no sea futura.',
  dueOn: 'Poné una fecha, como 10/1.',
})

type Props = {
  product?: ProductView
  /** Una anulada, para cargarla de nuevo con los mismos datos. */
  voided?: ExpenseView
  onClose: () => void
  /** Con el gasto que creó; sin él, si se canceló. */
  onDone: (expense?: ExpenseView) => void
}

export function PurchaseForm({ product: given, voided, onClose, onDone }: Props) {
  const today = useToday()
  const { create } = useSavePurchase()
  const { data: suppliers = [] } = useSuppliers()
  const previous = voided?.purchase
  const { data: previousProduct } = useProductById(previous?.productId)
  const [chosen, setChosen] = useState<ProductView | null>(given ?? null)
  const [quantity, setQuantity] = useState(previous ? formatNumber(previous.quantity) : '')
  const [total, setTotal] = useState(voided ? formatMoney(voided.amount).replace('$', '') : '')
  const [purchasedOn, setPurchasedOn] = useState(previous?.purchasedOn ?? today)
  const [supplier, setSupplier] = useState(previous?.supplier ?? '')
  const [isPaid, setIsPaid] = useState(voided?.status !== 'pending')
  const [method, setMethod] = useState<PaymentMethod>(voided?.method ?? 'cash')
  const [dueOn, setDueOn] = useState(voided?.dueOn ?? '')
  /** El nombre del que se está creando. */
  const [newName, setNewName] = useState<string | null>(null)
  const isAnother = useRef(false)

  const product = chosen ?? (previousProduct?.isActive ? previousProduct : null)
  const isContainer = product?.tracking !== 'amount'
  const { error, clearError, showErrors, formProps } = useFieldErrors(MESSAGES(isContainer))
  const amount = parseMoney(total)
  const count = parseMoney(quantity)
  const isReady = product && amount > 0 && count > 0

  const { sending, onSubmit } = useSubmit(async () => {
    const another = isAnother.current
    isAnother.current = false
    const result = createPurchaseSchema(product?.tracking ?? 'container').safeParse({
      productId: product?.id,
      quantity: count,
      totalCost: amount,
      purchasedOn,
      supplier: supplier.trim() || null,
      payment: isPaid ? { status: 'paid', method } : { status: 'pending', dueOn },
    })
    const isFuture = purchasedOn > today
    if (!product || !result.success || isFuture) {
      // De `payment` puede faltar solo el vencimiento.
      const issues = result.error?.issues.map(({ path }) => ({ path: path.slice(-1) })) ?? []
      return showErrors([...issues, ...(isFuture ? [{ path: ['purchasedOn'] }] : [])])
    }
    const bought = `Sumamos ${boughtLabel(product.unit, count)} de ${product.name} y el gasto de ${formatMoney(amount)}.`
    const expense = await create(result.data, bought)
    if (!another) return onDone(expense)
    // Para pasar un ticket con varios insumos: la fecha, el proveedor y el pago quedan.
    setChosen(null)
    setQuantity('')
    setTotal('')
    formProps.ref.current?.querySelector<HTMLElement>('[role=combobox]')?.focus()
  })

  if (newName !== null) {
    return (
      <ProductForm
        name={newName}
        onClose={() => setNewName(null)}
        onSaved={(created) => {
          setChosen(created)
          clearError('productId')
          setNewName(null)
        }}
      />
    )
  }

  return (
    <Modal title="Cargar compra" size="lg" onClose={onClose}>
      <form {...formProps} onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
        <ModalBody>
          <ProductSelect
            value={product}
            onChange={(next) => {
              setChosen(next)
              clearError('productId')
            }}
            onCreate={setNewName}
            error={error('productId')}
          />
          <div className="grid items-start gap-x-4 gap-y-5 sm:grid-cols-2">
            <Input
              label={isContainer ? '¿Cuántos envases?' : `¿Cuánto? (${product!.unit})`}
              name="quantity"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              placeholder="0"
              inputMode={isContainer ? 'numeric' : 'decimal'}
              autoComplete="off"
              error={error('quantity')}
            />
            <Input
              label="Costo total"
              name="totalCost"
              start="$"
              value={total}
              onChange={(event) => setTotal(event.target.value)}
              placeholder="0"
              inputMode="decimal"
              autoComplete="off"
              error={error('totalCost')}
              help={isReady ? `${costLabel(product, amount / count)}${isContainer ? ' cada uno' : ''}` : undefined}
            />
            <DateInput
              label="Fecha"
              value={purchasedOn}
              onChange={(date) => {
                setPurchasedOn(date)
                clearError('purchasedOn')
              }}
              today={today}
              isPast
              error={error('purchasedOn')}
            />
            <Combobox
              label="Proveedor"
              optional
              value={supplier}
              onChange={setSupplier}
              options={suppliers.filter((name) => matches(name, supplier)).map((name) => ({ value: name, label: name }))}
              onPick={(option) => setSupplier(option.value)}
              maxLength={80}
              help={suppliers.length ? 'Elegí uno que ya uses o escribí uno nuevo.' : undefined}
            />
          </div>
          <section className="flex flex-col gap-4.5 border-t border-divider pt-4">
            <Checkbox toggle checked={isPaid} onChange={(event) => setIsPaid(event.target.checked)}>
              Ya está pagada
            </Checkbox>
            {isPaid ? (
              <MethodField value={method} onChange={setMethod} />
            ) : (
              <DateInput
                label="Vence"
                value={dueOn}
                onChange={(date) => {
                  setDueOn(date)
                  clearError('dueOn')
                }}
                today={today}
                error={error('dueOn')}
                help="Queda en Gastos, para pagar."
                className="sm:max-w-60"
              />
            )}
          </section>
          {isReady && (
            <p className="text-gray">
              Suma {boughtLabel(product.unit, count)} al stock y un gasto de {formatMoney(amount)} en Insumos.
            </p>
          )}
        </ModalBody>
        <ModalFooter>
          {/* No es submit, para que Enter guarde y cierre. */}
          <Button
            variant="subtle"
            disabled={sending}
            onClick={(event: MouseEvent<HTMLButtonElement>) => {
              isAnother.current = true
              event.currentTarget.form!.requestSubmit()
            }}
          >
            Guardar y cargar otra
          </Button>
          <Button type="submit" disabled={sending}>
            {sending ? 'Guardando…' : 'Guardar compra'}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  )
}
