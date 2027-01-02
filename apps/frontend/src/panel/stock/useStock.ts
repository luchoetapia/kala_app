import type {
  CreateProduct,
  CreatePurchase,
  DayMovements,
  ExpenseView,
  Loss,
  Paginated,
  ProductCount,
  ProductsQuery,
  ProductView,
  RecentMovements,
  UpdateProduct,
} from '@kala_app/shared'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiService } from '../../common/services/apiService.ts'
import { useExpensesKey } from '../expenses/useExpenses.ts'
import { usePanel } from '../usePanel.ts'

// Lleva el negocio: al cambiar de cuenta no se ven los datos de la anterior.
export const useStockKey = () => ['stock', usePanel().business.id]

export function useProducts({ page, pageSize, search, status }: ProductsQuery) {
  const params = new URLSearchParams({ page: `${page}`, pageSize: `${pageSize}`, search, status })
  return useQuery({
    queryKey: [...useStockKey(), 'list', { page, pageSize, search, status }],
    // Con lo buscado al lado, para no contar los resultados de una búsqueda con el texto de otra.
    queryFn: async ({ signal }) => ({
      ...(await apiService.get<Paginated<ProductView>>(`/products?${params}`, { signal })),
      search,
      status,
    }),
    placeholderData: keepPreviousData,
  })
}

/** Muestra lo que ya trajo el listado mientras pide la versión actual. */
export function useProduct(product: ProductView) {
  return useQuery({
    queryKey: [...useStockKey(), 'one', product.id],
    queryFn: ({ signal }) => apiService.get<ProductView>(`/products/${product.id}`, { signal }),
    placeholderData: product,
    // Al volver a abrirla, lo del listado es más nuevo que lo que quedaría guardado.
    gcTime: 0,
  })
}

/** Uno del que solo se sabe el id. Sin id no pide nada. */
export function useProductById(id?: string) {
  return useQuery({
    queryKey: [...useStockKey(), 'one', id],
    queryFn: ({ signal }) => apiService.get<ProductView>(`/products/${id}`, { signal }),
    enabled: !!id,
  })
}

export function useSuppliers() {
  return useQuery({
    queryKey: [...useStockKey(), 'suppliers'],
    // Solo son sugerencias: si fallan, se escribe el proveedor.
    queryFn: ({ signal }) => apiService.get<string[]>('/suppliers', { signal, silent: true }),
  })
}

/** Los últimos 20 movimientos. */
export function useRecentMovements(productId: string, enabled: boolean) {
  return useQuery({
    queryKey: [...useStockKey(), 'movements', productId],
    queryFn: ({ signal }) => apiService.get<RecentMovements>(`/products/${productId}/movements`, { signal }),
    enabled,
  })
}

/** Los de un día. */
export function useDayMovements(productId: string, day: string) {
  return useQuery({
    queryKey: [...useStockKey(), 'movements', productId, day],
    queryFn: ({ signal }) => apiService.get<DayMovements>(`/products/${productId}/movements/${day}`, { signal }),
  })
}

/** Guardan y actualizan todo lo que muestra insumos. */
export function useSaveProduct() {
  const queryClient = useQueryClient()
  const queryKey = useStockKey()

  async function save<T>(request: Promise<T>) {
    const saved = await request
    await queryClient.invalidateQueries({ queryKey })
    return saved
  }

  return {
    create: (values: CreateProduct) =>
      save(apiService.post<ProductView>('/products', values, { successMessage: `Creaste ${values.name}.` })),
    update: (id: string, changes: UpdateProduct) =>
      save(apiService.patch<ProductView>(`/products/${id}`, changes, { successMessage: 'Guardamos los cambios.' })),
    lose: ({ id, name }: ProductView, loss: Loss) =>
      save(apiService.post(`/products/${id}/losses`, loss, { successMessage: `Guardamos la pérdida de ${name}.` })),
    voidLoss: ({ id }: ProductView, movementId: string) =>
      save(
        apiService.put(`/products/${id}/losses/${movementId}/void`, undefined, {
          successMessage: 'Anulamos la pérdida. El stock volvió a sumarla.',
        }),
      ),
    count: ({ id, name }: ProductView, count: ProductCount) =>
      save(apiService.put(`/products/${id}/count`, count, { successMessage: `Corregimos el stock de ${name}.` })),
    async remove({ id, name }: ProductView) {
      await apiService.delete(`/products/${id}`, { successMessage: `Borraste ${name}.` })
      // La ficha abierta ya no existe: solo se vuelve a pedir el listado.
      await queryClient.invalidateQueries({ queryKey: [...queryKey, 'list'] })
    },
  }
}

/** Una compra cambia el stock y los gastos juntos. */
export function useSavePurchase() {
  const queryClient = useQueryClient()
  const keys = [useStockKey(), useExpensesKey()]

  async function save<T>(request: Promise<T>) {
    const saved = await request
    await Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })))
    return saved
  }

  return {
    create: (purchase: CreatePurchase, successMessage: string) =>
      save(apiService.post<ExpenseView>('/purchases', purchase, { successMessage })),
    cancel: (id: string) => save(apiService.put(`/purchases/${id}/void`)),
  }
}
