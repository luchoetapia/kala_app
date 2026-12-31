import {
  type Client,
  type ClientsQuery,
  type CreateClient,
  normalizePhone,
  type Paginated,
  type UpdateClient,
} from '@kala_app/shared'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiService } from '../../common/services/apiService.ts'
import { usePanel } from '../usePanel.ts'

// Lleva el negocio: al cambiar de cuenta no se ven los datos de la anterior.
const useClientsKey = () => ['clients', usePanel().business.id]

const listPath = (query: Partial<ClientsQuery>) =>
  `/clients?${new URLSearchParams(Object.entries(query).map(([key, value]) => [key, `${value}`]))}`

export function useClients(query: ClientsQuery) {
  return useQuery({
    queryKey: [...useClientsKey(), 'list', query],
    // Con los filtros al lado, para no contar los resultados de unos con el texto de otros.
    queryFn: async ({ signal }) => ({ ...(await apiService.get<Paginated<Client>>(listPath(query), { signal })), query }),
    placeholderData: keepPreviousData,
  })
}

/** Los primeros que coinciden con lo escrito, para elegir uno. */
export function useClientSearch(search: string) {
  const query = { search, pageSize: 6 } as const
  const { data, isError } = useQuery({
    queryKey: [...useClientsKey(), 'list', query],
    queryFn: async ({ signal }) => ({ ...(await apiService.get<Paginated<Client>>(listPath(query), { signal })), search }),
    enabled: search.length > 1,
    placeholderData: keepPreviousData,
  })
  return { data: search.length > 1 ? data : undefined, isError }
}

/** Cuántos tiene el negocio, con los archivados. Solo hace falta cuando el listado sin filtros viene vacío. */
export function useClientCount(enabled: boolean) {
  const query = { status: 'all', pageSize: 1 } as const
  return useQuery({
    queryKey: [...useClientsKey(), 'list', query],
    queryFn: async ({ signal }) => (await apiService.get<Paginated<Client>>(listPath(query), { signal })).total,
    enabled,
  })
}

/** Quién más tiene ese teléfono, aunque esté archivado. */
export function useSamePhone(text: string, exceptId?: string) {
  const phone = normalizePhone(text)
  const query = { search: phone ?? '', status: 'all' } as const
  const { data } = useQuery({
    queryKey: [...useClientsKey(), 'list', query],
    // Es solo un aviso: si falla, se guarda igual.
    queryFn: ({ signal }) => apiService.get<Paginated<Client>>(listPath(query), { signal, silent: true }),
    enabled: phone !== null,
  })
  return data?.items.find((client) => client.phone === phone && client.id !== exceptId)
}

/** Muestra lo que ya trajo el listado mientras pide la versión actual. */
export function useClient(client: Client) {
  return useQuery({
    queryKey: [...useClientsKey(), 'one', client.id],
    queryFn: ({ signal }) => apiService.get<Client>(`/clients/${client.id}`, { signal }),
    placeholderData: client,
    // Al volver a abrirla, lo del listado es más nuevo que lo que quedaría guardado.
    gcTime: 0,
  })
}

/** Guardan y actualizan todo lo que muestra clientes. */
export function useSaveClient() {
  const queryClient = useQueryClient()
  const queryKey = useClientsKey()

  return {
    /** Con lo mínimo, mientras se carga otra cosa. */
    createQuick(name: string, phone: string) {
      return this.create({
        name,
        phone: phone.trim() || null,
        email: null,
        birthDay: null,
        birthMonth: null,
        notes: null,
        acceptsReminders: false,
      })
    },
    async create(values: CreateClient) {
      const client = await apiService.post<Client>('/clients', values, { successMessage: `Creaste a ${values.name}.` })
      await queryClient.invalidateQueries({ queryKey })
      return client
    },
    async update(id: string, changes: UpdateClient, successMessage: string) {
      await apiService.patch(`/clients/${id}`, changes, { successMessage })
      await queryClient.invalidateQueries({ queryKey })
    },
    async remove({ id, name }: Client) {
      await apiService.delete(`/clients/${id}`, { successMessage: `Borraste a ${name}.` })
      // Solo el listado: la ficha sigue abierta y volver a pedirla daría error.
      await queryClient.invalidateQueries({ queryKey: [...queryKey, 'list'] })
    },
  }
}
