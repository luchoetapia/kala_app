import { type ExpenseCategoryView, expenseCategorySchema } from '@kala_app/shared'
import { Button } from '../../common/components/Button.tsx'
import { Checkbox } from '../../common/components/Checkbox.tsx'
import { Input } from '../../common/components/Input.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { useFieldErrors } from '../../common/helpers/useFieldErrors.ts'
import { useSubmit } from '../../common/helpers/useSubmit.ts'
import { useSaveExpenseCategory } from './useExpenses.ts'

type Props = {
  /** Sin esto, crea una. */
  category?: ExpenseCategoryView
  onClose: () => void
  /** A la lista de categorías. */
  onBack: () => void
}

export function CategoryForm({ category, onClose, onBack }: Props) {
  const { create, update } = useSaveExpenseCategory()
  const { error, showErrors, formProps } = useFieldErrors({ name: 'Escribí el nombre de la categoría.' })

  const { sending, onSubmit } = useSubmit(async (fields) => {
    const result = expenseCategorySchema.safeParse({ name: fields.name, isActive: !category || 'isActive' in fields })
    if (!result.success) return showErrors(result.error.issues)
    if (category) await update(category.id, result.data)
    else await create(result.data)
    onBack()
  })

  return (
    <Modal title={category ? 'Editar categoría' : 'Nueva categoría'} onClose={onClose}>
      <form {...formProps} onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
        <ModalBody>
          <Input label="Nombre" name="name" defaultValue={category?.name} maxLength={60} autoComplete="off" error={error('name')} />
          {category && (
            <Checkbox
              boxed
              name="isActive"
              defaultChecked={category.isActive}
              description="Se puede elegir al cargar un gasto. Si la desactivás, los gastos que ya la usan la conservan."
            >
              Activa
            </Checkbox>
          )}
        </ModalBody>
        <ModalFooter>
          <Button variant="subtle" onClick={onBack}>
            Volver
          </Button>
          <Button type="submit" disabled={sending}>
            {sending ? 'Guardando…' : category ? 'Guardar cambios' : 'Agregar categoría'}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  )
}
