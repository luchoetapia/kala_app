import {
  createExpenseSchema,
  type ExpenseView,
  monthOf,
  type PaymentMethod,
  updateExpenseSchema,
} from '@kala_app/shared'
import { useState } from 'react'
import { Alert } from '../../common/components/Alert.tsx'
import { Button } from '../../common/components/Button.tsx'
import { Checkbox } from '../../common/components/Checkbox.tsx'
import { DateInput } from '../../common/components/DateInput.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { parseMoney } from '../../common/helpers/format.ts'
import { useFieldErrors } from '../../common/helpers/useFieldErrors.ts'
import { useSubmit } from '../../common/helpers/useSubmit.ts'
import { useToday } from '../useNow.ts'
import { DayOfMonthInput } from './DayOfMonthInput.tsx'
import { ExpenseFields } from './ExpenseFields.tsx'
import { EXPENSE_MESSAGES } from './expenseLabels.ts'
import { MethodField } from './MethodField.tsx'
import { parseRecurring } from './parseRecurring.ts'
import { useExpenseCategories, useSaveExpense, useSaveRecurringExpense } from './useExpenses.ts'

type Props = {
  /** Uno pendiente, para editarlo. Sin esto, crea uno. */
  expense?: ExpenseView
  onClose: () => void
  /** A cargar una compra de insumos. */
  onPurchase: () => void
  /** Con el mes donde se ve: lo pendiente está siempre en el actual. */
  onSaved: (month: string) => void
}

export function ExpenseForm({ expense, onClose, onPurchase, onSaved }: Props) {
  const today = useToday()
  const { create, update } = useSaveExpense()
  const recurring = useSaveRecurringExpense()
  const [categoryId, setCategoryId] = useState(expense?.category.id ?? '')
  const { data: categories } = useExpenseCategories()
  const isSupplies = !expense && !!categories?.find(({ id }) => id === categoryId)?.isSystem
  const [repeats, setRepeats] = useState(false)
  const [isPaid, setIsPaid] = useState(!expense)
  const [paidOn, setPaidOn] = useState(today)
  const [dueOn, setDueOn] = useState(expense?.dueOn ?? '')
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const { error, clearError, showErrors, formProps } = useFieldErrors(EXPENSE_MESSAGES)

  const { sending, onSubmit } = useSubmit(async (fields) => {
    const { description } = fields
    const amount = parseMoney(fields.amount)

    if (repeats) {
      const { data, issues } = parseRecurring(fields, categoryId, true)
      if (!data) return showErrors(issues)
      await recurring.create(data)
      return onSaved(monthOf(today))
    }

    if (expense) {
      const result = updateExpenseSchema.required().safeParse({ categoryId, description, amount, dueOn })
      if (!result.success) return showErrors(result.error.issues)
      await update(expense.id, result.data)
      return onSaved(monthOf(today))
    }

    const result = createExpenseSchema.safeParse(
      isPaid
        ? { categoryId, description, amount, status: 'paid', method, paidOn }
        : { categoryId, description, amount, status: 'pending', dueOn },
    )
    const isFuture = isPaid && paidOn > today
    if (!result.success || isFuture) {
      return showErrors([...(result.error?.issues ?? []), ...(isFuture ? [{ path: ['paidOn'] }] : [])])
    }
    await create(result.data)
    onSaved(monthOf(isPaid ? paidOn : today))
  })

  const dueInput = (
    <DateInput
      label="Vence"
      value={dueOn}
      onChange={(date) => {
        setDueOn(date)
        clearError('dueOn')
      }}
      today={today}
      error={error('dueOn')}
      className="sm:max-w-60"
    />
  )

  return (
    <Modal title={expense ? 'Editar gasto' : 'Nuevo gasto'} size="lg" onClose={onClose}>
      <form {...formProps} onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
        <ModalBody>
          <ExpenseFields
            saved={expense}
            categoryId={categoryId}
            onCategoryChange={(id) => {
              setCategoryId(id)
              clearError('categoryId')
            }}
            isEstimated={repeats}
            error={error}
          />
          {isSupplies && (
            <Alert level="info" tinted>
              <p className="mb-2.5">Si lo llevás en el stock, cargalo como compra: suma el stock y el gasto juntos.</p>
              <Button variant="subtle" size="sm" onClick={onPurchase}>
                Cargar como compra
              </Button>
            </Alert>
          )}
          {expense ? (
            dueInput
          ) : (
            <section className="flex flex-col gap-4.5 border-t border-divider pt-4">
              <Checkbox
                toggle
                checked={repeats}
                onChange={(event) => setRepeats(event.target.checked)}
                description="Cada mes te va a aparecer para pagar."
              >
                Se repite todos los meses
              </Checkbox>
              {repeats ? (
                <DayOfMonthInput error={error('dayOfMonth')} />
              ) : (
                <>
                  <Checkbox toggle checked={isPaid} onChange={(event) => setIsPaid(event.target.checked)}>
                    Ya está pagado
                  </Checkbox>
                  {isPaid ? (
                    <>
                      <DateInput
                        label="Fecha"
                        value={paidOn}
                        onChange={(date) => {
                          setPaidOn(date)
                          clearError('paidOn')
                        }}
                        today={today}
                        isPast
                        error={error('paidOn')}
                        className="sm:max-w-60"
                      />
                      <MethodField value={method} onChange={setMethod} />
                    </>
                  ) : (
                    dueInput
                  )}
                </>
              )}
            </section>
          )}
        </ModalBody>
        <ModalFooter>
          <Button variant="subtle" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={sending}>
            {sending ? 'Guardando…' : expense ? 'Guardar cambios' : 'Guardar gasto'}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  )
}
