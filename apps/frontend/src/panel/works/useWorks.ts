import type { CompletedWork as CompletedWorkView, Paginated, WorksQuery } from '@kala_app/shared'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { apiService } from '../../common/services/apiService.ts'
import { type Json, useAppointmentsKey } from '../appointments/useAppointments.ts'

export type CompletedWork = Json<CompletedWorkView>

export function useWorks(query: WorksQuery) {
  const params = new URLSearchParams(Object.entries(query).flatMap(([key, value]) => (value ? [[key, `${value}`]] : [])))
  return useQuery({
    // Cuelga de los turnos: cualquier cambio en uno también actualiza esta lista.
    queryKey: [...useAppointmentsKey(), 'works', query],
    // Con los filtros al lado, para no contar los resultados de unos con el texto de otros.
    queryFn: async ({ signal }) => ({ ...(await apiService.get<Paginated<CompletedWork>>(`/works?${params}`, { signal })), query }),
    placeholderData: keepPreviousData,
    // Cada respuesta trae enlaces nuevos, y el navegador volvería a bajar todas las fotos.
    staleTime: 5 * 60_000,
  })
}
