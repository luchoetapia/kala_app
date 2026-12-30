import type { CustomFieldValues } from '@kala_app/shared'
import { useQuery } from '@tanstack/react-query'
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
