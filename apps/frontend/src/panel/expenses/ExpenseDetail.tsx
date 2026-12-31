import type { ExpenseView } from '@kala_app/shared'
import { useState } from 'react'
import { Button } from '../../common/components/Button.tsx'
import { ConfirmModal } from '../../common/components/ConfirmModal.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { formatDay } from '../../common/helpers/calendar.ts'
import { formatMoney } from '../../common/helpers/format.ts'
import { FactList } from '../components/FactList.tsx'
import { useToday } from '../useNow.ts'
import { isOverdue, METHOD_LABELS } from './expenseLabels.ts'
import { useSaveExpense } from './useExpenses.ts'

type Props = { expense: ExpenseView; onClose: () => void; onEdit: () => void; onPay: () => void }

export function ExpenseDetail({ expense, onClose, onEdit, onPay }: Props) {
  const today = useToday()
  const { cancel } = useSaveExpense()
  const [isVoiding, setIsVoiding] = useState(false)
  const { description, category, amount, status, dueOn, paidOn, method, isEstimated } = expense
  const isPending = status === 'pending'

  if (isVoiding) {
    return (
      <ConfirmModal
        title={`¿Anular ${description}?`}
        action="Anular gasto"
        sendingLabel="Anulando…"
        onConfirm={async () => {
          await cancel(expense)
          onClose()
        }}
        onClose={onClose}
        onBack={() => setIsVoiding(false)}
      >
        Deja de contar en tus gastos. Si te equivocaste en un dato, anulalo y cargalo de nuevo.
      </ConfirmModal>
    )
  }

  const facts = [
    [isEstimated ? 'Monto estimado' : 'Monto', formatMoney(amount)],
    ['Estado', !isPending ? 'Pagado' : isOverdue(expense, today) ? 'Vencido' : 'Para pagar'],
    ...(dueOn ? [['Vencimiento', formatDay(dueOn)]] : []),
    ...(paidOn ? [['Fecha de pago', formatDay(paidOn)]] : []),
    ...(method ? [['Medio de pago', METHOD_LABELS[method]]] : []),
  ]

  return (
    <Modal title={description} brand subtitle={category.name} onClose={onClose}>
      <ModalBody>
        <FactList facts={facts} />
      </ModalBody>
      <ModalFooter>
        <Button variant="subtle" onClick={() => setIsVoiding(true)} className="mr-auto">
          Anular
        </Button>
        {isPending ? (
          <>
            <Button variant="subtle" onClick={onEdit}>
              Editar
            </Button>
            <Button onClick={onPay}>Pagar</Button>
          </>
        ) : (
          <Button onClick={onClose}>Listo</Button>
        )}
      </ModalFooter>
    </Modal>
  )
}
