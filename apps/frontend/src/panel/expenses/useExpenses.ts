import type {
  CreateExpense,
  ExpenseCategoryValues,
  ExpenseCategoryView,
  ExpenseView,
  PayExpense,
  RecurringExpenseValues,
  RecurringExpenseView,
  UpdateExpense,
} from '@kala_app/shared'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiService } from '../../common/services/apiService.ts'
import { usePanel } from '../usePanel.ts'

// Lleva el negocio: al cambiar de cuenta no se ven los datos de la anterior.
const useExpensesKey = () => ['expenses', usePanel().business.id]

/** Los del mes, como 2027-01. En el actual vienen también los que quedaron sin pagar de antes. */
export function useExpenses(month: string) {
  return useQuery({
    queryKey: [...useExpensesKey(), 'month', month],
    queryFn: ({ signal }) => apiService.get<ExpenseView[]>(`/expenses?month=${month}`, { signal }),
    placeholderData: keepPreviousData,
  })
}

/** Todas, también las inactivas. */
export function useExpenseCategories() {
  return useQuery({
    queryKey: [...useExpensesKey(), 'categories'],
    queryFn: ({ signal }) => apiService.get<ExpenseCategoryView[]>('/expense-categories', { signal }),
  })
}

/** Todos, también los inactivos. */
export function useRecurringExpenses() {
  return useQuery({
    queryKey: [...useExpensesKey(), 'recurring'],
    queryFn: ({ signal }) => apiService.get<RecurringExpenseView[]>('/recurring-expenses', { signal }),
  })
}

/** Guardan y actualizan toda la sección: un gasto fijo o una categoría cambian lo que se ve en el mes. */
function useSave() {
  const queryClient = useQueryClient()
  const queryKey = useExpensesKey()
  return async (request: Promise<unknown>) => {
    await request
    await queryClient.invalidateQueries({ queryKey })
  }
}

export function useSaveExpense() {
  const save = useSave()
  return {
    create: (values: CreateExpense) =>
      save(apiService.post('/expenses', values, { successMessage: `Guardaste ${values.description}.` })),
    update: (id: string, changes: UpdateExpense) =>
      save(apiService.patch(`/expenses/${id}`, changes, { successMessage: 'Guardamos los cambios.' })),
    pay: ({ id, description }: ExpenseView, payment: PayExpense) =>
      save(apiService.put(`/expenses/${id}/payment`, payment, { successMessage: `Pagaste ${description}.` })),
    cancel: ({ id, description }: ExpenseView) =>
      save(apiService.put(`/expenses/${id}/void`, undefined, { successMessage: `Anulaste ${description}.` })),
  }
}

export function useSaveRecurringExpense() {
  const save = useSave()
  return {
    create: (values: RecurringExpenseValues) =>
      save(
        apiService.post('/recurring-expenses', values, {
          successMessage: `Cada mes vas a ver ${values.description} en “Para pagar”.`,
        }),
      ),
    update: (id: string, changes: Partial<RecurringExpenseValues>, successMessage: string) =>
      save(apiService.patch(`/recurring-expenses/${id}`, changes, { successMessage })),
  }
}

export function useSaveExpenseCategory() {
  const save = useSave()
  return {
    create: (values: ExpenseCategoryValues) =>
      save(apiService.post('/expense-categories', values, { successMessage: `Agregaste ${values.name}.` })),
    update: (id: string, values: ExpenseCategoryValues) =>
      save(apiService.patch(`/expense-categories/${id}`, values, { successMessage: 'Guardamos los cambios.' })),
  }
}
