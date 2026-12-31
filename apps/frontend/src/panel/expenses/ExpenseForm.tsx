import {
  createExpenseSchema,
  type ExpenseView,
  monthOf,
  type PaymentMethod,
  recurringExpenseSchema,
  updateExpenseSchema,
} from '@kala_app/shared'
import { useState } from 'react'
import { Button } from '../../common/components/Button.tsx'
import { Checkbox } from '../../common/components/Checkbox.tsx'
import { DateInput } from '../../common/components/DateInput.tsx'
import { Input } from '../../common/components/Input.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { parseMoney } from '../../common/helpers/format.ts'
import { useFieldErrors } from '../../common/helpers/useFieldErrors.ts'
import { useSubmit } from '../../common/helpers/useSubmit.ts'
import { useToday } from '../useNow.ts'
import { ExpenseFields } from './ExpenseFields.tsx'
import { EXPENSE_MESSAGES } from './expenseLabels.ts'
import { MethodField } from './MethodField.tsx'
import { useSaveExpense, useSaveRecurringExpense } from './useExpenses.ts'

const MESSAGES = { ...EXPENSE_MESSAGES, dayOfMonth: 'Poné un día, del 1 al 31.' }

type Props = {
  /** Uno pendiente, para editarlo. Sin esto, crea uno. */
  expense?: ExpenseView
  onClose: () => void
  /** Con el mes donde quedó. */
  onSaved: (month: string) => void
}

export function ExpenseForm({ expense, onClose, onSaved }: Props) {
  const today = useToday()
  const { create, update } = useSaveExpense()
  const recurring = useSaveRecurringExpense()
  const [categoryId, setCategoryId] = useState(expense?.category.id ?? '')
  const [repeats, setRepeats] = useState(false)
  const [isPaid, setIsPaid] = useState(!expense)
  const [paidOn, setPaidOn] = useState(today)
  const [dueOn, setDueOn] = useState(expense?.dueOn ?? '')
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const { error, clearError, showErrors, formProps } = useFieldErrors(MESSAGES)

  const { sending, onSubmit } = useSubmit(async (fields) => {
    const { description } = fields
    const amount = parseMoney(fields.amount)

    if (repeats) {
      const result = recurringExpenseSchema.safeParse({
        categoryId,
        description,
        estimatedAmount: amount,
        dayOfMonth: Number(fields.dayOfMonth),
        isActive: true,
      })
      if (!result.success) {
        return showErrors(result.error.issues.map(({ path }) => ({ path: path[0] === 'estimatedAmount' ? ['amount'] : path })))
      }
      await recurring.create(result.data)
      return onSaved(monthOf(today))
    }

    if (expense) {
      const result = updateExpenseSchema.required().safeParse({ categoryId, description, amount, dueOn })
      if (!result.success) return showErrors(result.error.issues)
      await update(expense.id, result.data)
      return onSaved(monthOf(result.data.dueOn))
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
    onSaved(monthOf(isPaid ? paidOn : dueOn))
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
                <Input
                  label="Día del mes en que vence"
                  name="dayOfMonth"
                  inputMode="numeric"
                  maxLength={2}
                  autoComplete="off"
                  placeholder="10"
                  error={error('dayOfMonth')}
                  className="sm:max-w-60"
                />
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
