import type { ExpenseView } from '@kala_app/shared'
import { useState } from 'react'
import { Button } from '../../common/components/Button.tsx'
import { ConfirmModal } from '../../common/components/ConfirmModal.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { PurchaseForm } from './PurchaseForm.tsx'
import { boughtLabel } from './stockLabels.ts'
import { useSavePurchase } from './useStock.ts'

type Props = {
  /** El gasto que creó la compra. */
  expense: ExpenseView
  onClose: () => void
  onBack: () => void
}

/** Anula una compra y ofrece cargarla de nuevo, para corregir un dato sin escribir todo otra vez. */
export function VoidPurchase({ expense, onClose, onBack }: Props) {
  const { cancel } = useSavePurchase()
  const [step, setStep] = useState<'ask' | 'done' | 'again'>('ask')
  const { id, unit, quantity } = expense.purchase!

  if (step === 'again') return <PurchaseForm voided={expense} onClose={onClose} onDone={onClose} />
  if (step === 'done') {
    return (
      <Modal title="Anulaste la compra" onClose={onClose}>
        <ModalBody>
          <p className="text-[17px] text-muted">
            Sacamos del stock {boughtLabel(unit, quantity)} de {expense.description} y el gasto ya no cuenta. Si te equivocaste en un dato,
            cargala de nuevo: queda todo puesto para corregirlo.
          </p>
        </ModalBody>
        <ModalFooter>
          <Button variant="subtle" onClick={() => setStep('again')}>
            Cargarla de nuevo
          </Button>
          <Button onClick={onClose}>Listo</Button>
        </ModalFooter>
      </Modal>
    )
  }
  return (
    <ConfirmModal
      title={`¿Anular la compra de ${expense.description}?`}
      action="Anular compra"
      sendingLabel="Anulando…"
      onConfirm={async () => {
        await cancel(id)
        setStep('done')
      }}
      onClose={onClose}
      onBack={onBack}
    >
      Se {quantity === 1 ? 'saca' : 'sacan'} del stock {boughtLabel(unit, quantity)} y deja de contar en tus gastos.
    </ConfirmModal>
  )
}
