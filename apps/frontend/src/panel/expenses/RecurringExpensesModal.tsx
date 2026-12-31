import type { RecurringExpenseView } from '@kala_app/shared'
import { Badge } from '../../common/components/Badge.tsx'
import { Button } from '../../common/components/Button.tsx'
import { Icon } from '../../common/components/Icon.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { formatMoney } from '../../common/helpers/format.ts'
import { LoadState } from '../components/LoadState.tsx'
import { useRecurringExpenses } from './useExpenses.ts'

type Props = {
  onClose: () => void
  /** Sin gasto fijo, agrega uno. */
  onEdit: (recurring?: RecurringExpenseView) => void
}

export function RecurringExpensesModal({ onClose, onEdit }: Props) {
  const { data, isError, refetch } = useRecurringExpenses()

  return (
    <Modal title="Gastos fijos" size="lg" onClose={onClose}>
      <ModalBody>
        <p className="text-muted">Cada mes aparecen en “Para pagar”. El monto es estimado: lo confirmás al pagar.</p>
        {!data && <LoadState failed={isError} message="No pudimos cargar los gastos fijos." onRetry={refetch} />}
        {data?.length === 0 && (
          <p className="surface-mist rounded-[14px] p-4.5">Todavía no hay ninguno. Por ejemplo: alquiler, luz o internet.</p>
        )}
        {!!data?.length && (
          <ul>
            {data.map((recurring) => (
              <li key={recurring.id} className="flex items-center gap-2 border-t border-divider py-3">
                <div className="min-w-0 flex-1 wrap-anywhere">
                  <p className={`font-semibold ${recurring.isActive ? '' : 'text-gray'}`}>{recurring.description}</p>
                  <p className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-gray">
                    {recurring.category.name} · Vence el {recurring.dayOfMonth}
                    {!recurring.isActive && <Badge>Inactivo</Badge>}
                  </p>
                </div>
                <p className="font-semibold tabular-nums">{formatMoney(recurring.estimatedAmount)}</p>
                <Button variant="ghost" size="icon" aria-label={`Editar ${recurring.description}`} onClick={() => onEdit(recurring)}>
                  <Icon name="edit" className="size-5.5" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </ModalBody>
      <ModalFooter>
        <Button variant="subtle" onClick={onClose}>
          Listo
        </Button>
        <Button onClick={() => onEdit()}>Agregar gasto fijo</Button>
      </ModalFooter>
    </Modal>
  )
}
