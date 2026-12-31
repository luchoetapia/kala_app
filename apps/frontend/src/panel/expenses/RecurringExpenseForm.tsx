import type { RecurringExpenseView } from '@kala_app/shared'
import { useState } from 'react'
import { Button } from '../../common/components/Button.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { useFieldErrors } from '../../common/helpers/useFieldErrors.ts'
import { useSubmit } from '../../common/helpers/useSubmit.ts'
import { DayOfMonthInput } from './DayOfMonthInput.tsx'
import { ExpenseFields } from './ExpenseFields.tsx'
import { EXPENSE_MESSAGES } from './expenseLabels.ts'
import { parseRecurring } from './parseRecurring.ts'
import { useSaveRecurringExpense } from './useExpenses.ts'

type Props = {
  /** Sin esto, crea uno. */
  recurring?: RecurringExpenseView
  onClose: () => void
  /** A la lista de gastos fijos. */
  onBack: () => void
}

export function RecurringExpenseForm({ recurring, onClose, onBack }: Props) {
  const { create, update } = useSaveRecurringExpense()
  const [categoryId, setCategoryId] = useState(recurring?.categoryId ?? '')
  const { error, clearError, showErrors, formProps } = useFieldErrors(EXPENSE_MESSAGES)

  const { sending, onSubmit } = useSubmit(async (fields) => {
    const { data, issues } = parseRecurring(fields, categoryId, recurring?.isActive ?? true)
    if (!data) return showErrors(issues)
    if (recurring) await update(recurring.id, data, 'Guardamos los cambios.')
    else await create(data)
    onBack()
  })

  const toggle = useSubmit(async () => {
    const { id, description, isActive } = recurring!
    const message = isActive
      ? `${description} ya no se repite. Los gastos cargados se conservan.`
      : `${description} vuelve a repetirse todos los meses.`
    await update(id, { isActive: !isActive }, message)
    onBack()
  })

  return (
    <Modal title={recurring ? 'Editar gasto fijo' : 'Nuevo gasto fijo'} size="lg" onClose={onClose}>
      <form {...formProps} id="recurring-expense" onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
        <ModalBody>
          {recurring && <p className="text-muted">Los cambios valen para los próximos meses. Los que ya están para pagar se editan aparte.</p>}
          <ExpenseFields
            saved={recurring && { ...recurring, amount: recurring.estimatedAmount }}
            categoryId={categoryId}
            onCategoryChange={(id) => {
              setCategoryId(id)
              clearError('categoryId')
            }}
            isEstimated
            error={error}
          />
          <DayOfMonthInput defaultValue={recurring?.dayOfMonth} error={error('dayOfMonth')} />
        </ModalBody>
      </form>
      <ModalFooter>
        {recurring && (
          <form onSubmit={toggle.onSubmit} className="mr-auto">
            <Button type="submit" variant="subtle" disabled={toggle.sending}>
              {recurring.isActive ? 'Desactivar' : 'Activar'}
            </Button>
          </form>
        )}
        <Button variant="subtle" onClick={onBack}>
          Volver
        </Button>
        <Button type="submit" form="recurring-expense" disabled={sending}>
          {sending ? 'Guardando…' : recurring ? 'Guardar cambios' : 'Agregar gasto fijo'}
        </Button>
      </ModalFooter>
    </Modal>
  )
}
