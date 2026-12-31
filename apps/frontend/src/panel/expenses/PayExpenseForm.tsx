import { type ExpenseView, payExpenseSchema, type PaymentMethod } from '@kala_app/shared'
import { useState } from 'react'
import { Button } from '../../common/components/Button.tsx'
import { DateInput } from '../../common/components/DateInput.tsx'
import { Input } from '../../common/components/Input.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { parseMoney } from '../../common/helpers/format.ts'
import { useFieldErrors } from '../../common/helpers/useFieldErrors.ts'
import { useSubmit } from '../../common/helpers/useSubmit.ts'
import { priceText } from '../appointments/rows.ts'
import { useToday } from '../useNow.ts'
import { dueLabel, EXPENSE_MESSAGES } from './expenseLabels.ts'
import { MethodField } from './MethodField.tsx'
import { useSaveExpense } from './useExpenses.ts'

export function PayExpenseForm({ expense, onClose }: { expense: ExpenseView; onClose: () => void }) {
  const today = useToday()
  const { pay } = useSaveExpense()
  const [paidOn, setPaidOn] = useState(today)
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const { error, clearError, showErrors, formProps } = useFieldErrors(EXPENSE_MESSAGES)

  const { sending, onSubmit } = useSubmit(async (fields) => {
    const result = payExpenseSchema.safeParse({ amount: expense.purchase ? expense.amount : parseMoney(fields.amount), method, paidOn })
    const isFuture = paidOn > today
    if (!result.success || isFuture) {
      return showErrors([...(result.error?.issues ?? []), ...(isFuture ? [{ path: ['paidOn'] }] : [])])
    }
    await pay(expense, result.data)
    onClose()
  })

  return (
    <Modal title={`Pagar ${expense.description}`} subtitle={dueLabel(expense, today)} onClose={onClose}>
      <form {...formProps} onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
        <ModalBody>
          <div className="grid items-start gap-x-4 gap-y-5 sm:grid-cols-2">
            <Input
              label="Monto"
              name="amount"
              start="$"
              defaultValue={priceText(expense.amount)}
              inputMode="decimal"
              autoComplete="off"
              error={error('amount')}
              disabled={!!expense.purchase}
              help={expense.purchase ? 'Es lo que costó la compra.' : expense.isEstimated ? 'Es un estimado. Poné lo que dice la factura.' : undefined}
            />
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
            />
          </div>
          <MethodField value={method} onChange={setMethod} />
        </ModalBody>
        <ModalFooter>
          <Button variant="subtle" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={sending}>
            {sending ? 'Guardando…' : 'Marcar como pagado'}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  )
}
