import type { Paginated, ServicesQuery, ServiceValues } from '@kala_app/shared'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiService } from '../../common/services/apiService.ts'
import { usePanel } from '../usePanel.ts'

export type Service = ServiceValues & { id: string }

// Lleva el negocio: al cambiar de cuenta no se ven los datos de la anterior.
const useServicesKey = () => ['services', usePanel().business.id]

export function useServices({ page, pageSize, search, sort }: ServicesQuery) {
  const params = new URLSearchParams({ page: `${page}`, pageSize: `${pageSize}`, search, sort })
  return useQuery({
    queryKey: [...useServicesKey(), 'list', { page, pageSize, search, sort }],
    // Con lo buscado al lado, para no contar los resultados de una búsqueda con el texto de otra.
    queryFn: async ({ signal }) => ({
      ...(await apiService.get<Paginated<Service>>(`/services?${params}`, { signal })),
      search,
    }),
    // Al buscar o cambiar de página se sigue viendo lo anterior hasta que llega lo nuevo.
    placeholderData: keepPreviousData,
  })
}

/** Muestra lo que ya trajo el listado mientras pide la versión actual. */
export function useService(service: Service) {
  return useQuery({
    queryKey: [...useServicesKey(), 'one', service.id],
    queryFn: ({ signal }) => apiService.get<Service>(`/services/${service.id}`, { signal }),
    placeholderData: service,
    // Al volver a abrirla, lo del listado es más nuevo que lo que quedaría guardado.
    gcTime: 0,
  })
}

/** Todos, para elegir uno: también los inactivos, que pueden estar en un turno viejo. */
export function useAllServices() {
  return useQuery({
    queryKey: [...useServicesKey(), 'all'],
    async queryFn({ signal }) {
      const services: Service[] = []
      for (let page = 1; ; page++) {
        const { items, total } = await apiService.get<Paginated<Service>>(`/services?page=${page}&pageSize=100`, { signal })
        services.push(...items)
        if (!items.length || services.length >= total) return services
      }
    },
  })
}

export function useCategories() {
  return useQuery({
    queryKey: [...useServicesKey(), 'categories'],
    // Solo son sugerencias: si fallan, se escribe la categoría.
    queryFn: ({ signal }) => apiService.get<string[]>('/services/categories', { signal, silent: true }),
  })
}

/** Guardan y actualizan todo lo que muestra servicios. */
export function useSaveService() {
  const queryClient = useQueryClient()
  const queryKey = useServicesKey()

  async function save(request: Promise<Service>) {
    await request
    await queryClient.invalidateQueries({ queryKey })
  }

  return {
    create: (values: ServiceValues) =>
      save(apiService.post('/services', values, { successMessage: `Creaste ${values.name}.` })),
    update: (id: string, changes: Partial<ServiceValues>, successMessage: string) =>
      save(apiService.patch(`/services/${id}`, changes, { successMessage })),
  }
}
