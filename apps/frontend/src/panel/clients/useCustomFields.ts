import type { CustomFieldValues } from '@kala_app/shared'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { apiService } from '../../common/services/apiService.ts'
import { usePanel } from '../usePanel.ts'

export type CustomField = CustomFieldValues & { id: string }

// Lleva el negocio: al cambiar de cuenta no se ven los datos de la anterior.
const useCustomFieldsKey = () => ['customFields', usePanel().business.id]

/** Todos, también los desactivados, en el orden de la ficha. */
export function useCustomFields() {
  return useQuery({
    queryKey: [...useCustomFieldsKey(), 'list'],
    queryFn: ({ signal }) => apiService.get<CustomField[]>('/custom-fields', { signal }),
  })
}

/** Lo que ya cargaron los clientes en ese campo no se puede quitar. */
export function useFieldUsage(id: string | undefined) {
  return useQuery({
    queryKey: [...useCustomFieldsKey(), 'usage', id],
    queryFn: ({ signal }) =>
      apiService.get<{ isUsed: boolean; usedOptionIds: string[] }>(`/custom-fields/${id}/usage`, { signal }),
    enabled: id !== undefined,
    gcTime: 0,
  })
}

/** Guardan y actualizan la ficha. */
export function useSaveCustomField() {
  const queryClient = useQueryClient()
  const queryKey = [...useCustomFieldsKey(), 'list']

  async function save(request: Promise<unknown>) {
    await request
    await queryClient.invalidateQueries({ queryKey })
  }

  return {
    create: (values: CustomFieldValues) =>
      save(apiService.post('/custom-fields', values, { successMessage: `Agregaste ${values.label} a la ficha.` })),
    update: (id: string, changes: Partial<CustomFieldValues>, successMessage: string) =>
      save(apiService.patch(`/custom-fields/${id}`, changes, { successMessage })),
    order: (ids: string[]) => save(apiService.put('/custom-fields/order', { ids })),
    remove: ({ id, label }: CustomField) =>
      save(apiService.delete(`/custom-fields/${id}`, { successMessage: `Borraste el campo ${label}.` })),
  }
}
