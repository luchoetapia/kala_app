import type { ExpenseCategoryView } from '@kala_app/shared'
import { Badge } from '../../common/components/Badge.tsx'
import { Button } from '../../common/components/Button.tsx'
import { Icon } from '../../common/components/Icon.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { LoadState } from '../components/LoadState.tsx'
import { useExpenseCategories } from './useExpenses.ts'

type Props = {
  onClose: () => void
  /** Sin categoría, agrega una. */
  onEdit: (category?: ExpenseCategoryView) => void
}

export function CategoriesModal({ onClose, onEdit }: Props) {
  const { data, isError, refetch } = useExpenseCategories()

  return (
    <Modal title="Categorías de gastos" onClose={onClose}>
      <ModalBody>
        {!data && <LoadState failed={isError} message="No pudimos cargar las categorías." onRetry={refetch} />}
        {data && (
          <ul>
            {data.map((category) => (
              <li key={category.id} className="flex min-h-14 items-center gap-2 border-t border-divider py-1.5">
                <p className={`flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 font-semibold wrap-anywhere ${category.isActive ? '' : 'text-gray'}`}>
                  {category.name}
                  {!category.isActive && <Badge>Inactiva</Badge>}
                </p>
                {category.isSystem ? (
                  <p className="text-gray">La usan las compras</p>
                ) : (
                  <Button variant="ghost" size="icon" aria-label={`Editar ${category.name}`} onClick={() => onEdit(category)}>
                    <Icon name="edit" className="size-5.5" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </ModalBody>
      <ModalFooter>
        <Button variant="subtle" onClick={onClose}>
          Listo
        </Button>
        <Button onClick={() => onEdit()}>Agregar categoría</Button>
      </ModalFooter>
    </Modal>
  )
}
