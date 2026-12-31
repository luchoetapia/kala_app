import type { CreateProduct, Paginated, ProductsQuery, ProductView, UpdateProduct } from '@kala_app/shared'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiService } from '../../common/services/apiService.ts'
import { usePanel } from '../usePanel.ts'

// Lleva el negocio: al cambiar de cuenta no se ven los datos de la anterior.
const useStockKey = () => ['stock', usePanel().business.id]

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
    async remove({ id, name }: ProductView) {
      await apiService.delete(`/products/${id}`, { successMessage: `Borraste ${name}.` })
      // La ficha abierta ya no existe: solo se vuelve a pedir el listado.
      await queryClient.invalidateQueries({ queryKey: [...queryKey, 'list'] })
    },
  }
}
