import type { ReactNode } from 'react'
import { useSubmit } from '../helpers/useSubmit.ts'
import { Button } from './Button.tsx'
import { Modal, ModalBody, ModalFooter } from './Modal.tsx'

type Props = {
  title: string
  /** Qué va a pasar. */
  children: ReactNode
  /** Lo que hace el botón, como Anular gasto. */
  action: string
  sendingLabel: string
  onConfirm: () => Promise<unknown>
  onClose: () => void
  onBack: () => void
}

/** Pregunta antes de algo que no se puede deshacer. */
export function ConfirmModal({ title, children, action, sendingLabel, onConfirm, onClose, onBack }: Props) {
  const { sending, onSubmit } = useSubmit(onConfirm)

  return (
    <Modal title={title} onClose={onClose}>
      <ModalBody>
        <p className="text-[17px] text-muted">{children}</p>
        <p className="text-[17px] font-semibold">No se puede deshacer.</p>
      </ModalBody>
      <ModalFooter>
        <Button variant="subtle" onClick={onBack}>
          Volver
        </Button>
        <form onSubmit={onSubmit}>
          <Button type="submit" variant="danger" disabled={sending}>
            {sending ? sendingLabel : action}
          </Button>
        </form>
      </ModalFooter>
    </Modal>
  )
}
