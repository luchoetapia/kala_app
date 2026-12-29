import type {
  CreateProfessional,
  Paginated,
  ProfessionalsQuery,
  ProfessionalValues,
  ScheduleSlot,
  UpdateProfessional,
} from '@kala_app/shared'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiService } from '../../common/services/apiService.ts'
import { usePanel } from '../usePanel.ts'

export type TimeOff = { id: string; startAt: string; endAt: string; reason: string | null }

type Professional = ProfessionalValues & {
  id: string
  photoUrl: string | null
  user: { status: 'active' | 'invited'; email: string; isMe: boolean } | null
}
export type ListedProfessional = Professional & {
  weekdays: number[]
  /** La actual o la primera de los próximos 7 días. */
  upcomingTimeOff: TimeOff | null
}
export type ProfessionalProfile = Professional & { schedule: ScheduleSlot[]; timeOff: TimeOff[] }

export type TeamSummary = { active: number; limit: number; includesMe: boolean }

// Lleva el negocio: al cambiar de cuenta no se ven los datos de la anterior.
const useProfessionalsKey = () => ['professionals', usePanel().business.id]

export function useProfessionals(query: ProfessionalsQuery) {
  const params = new URLSearchParams(Object.entries(query).map(([key, value]) => [key, `${value}`]))
  return useQuery({
    queryKey: [...useProfessionalsKey(), 'list', query],
    // Con los filtros al lado, para no contar los resultados de unos con el texto de otros.
    queryFn: async ({ signal }) => ({
      ...(await apiService.get<Paginated<ListedProfessional>>(`/professionals?${params}`, { signal })),
      query,
    }),
    placeholderData: keepPreviousData,
  })
}

export function useTeamSummary() {
  return useQuery({
    queryKey: [...useProfessionalsKey(), 'summary'],
    // Si falla, la pantalla se usa igual: el cupo lo controla la API al guardar.
    queryFn: ({ signal }) => apiService.get<TeamSummary>('/professionals/summary', { signal, silent: true }),
  })
}

export function useProfessional(id: string) {
  return useQuery({
    queryKey: [...useProfessionalsKey(), 'one', id],
    queryFn: ({ signal }) => apiService.get<ProfessionalProfile>(`/professionals/${id}`, { signal }),
    // Al volver a abrirla se pide de nuevo, para no editar sobre datos viejos.
    gcTime: 0,
  })
}

// Al llegar al tope se abren las opciones para sumar un lugar, en vez de una alerta.
const silent = ['limit_reached']

export const isLimitError = (error: unknown): error is ApiError & { details: { max: number } } =>
  error instanceof ApiError && error.code === 'limit_reached'

/** Guardan y actualizan todo lo que muestra profesionales. */
export function useSaveProfessional() {
  const queryClient = useQueryClient()
  const queryKey = useProfessionalsKey()

  async function save<T>(request: Promise<T>) {
    const saved = await request
    await queryClient.invalidateQueries({ queryKey })
    return saved
  }

  return {
    create: (values: CreateProfessional, successMessage: string) =>
      save(apiService.post<ProfessionalProfile>('/professionals', values, { successMessage, silent })),
    update: (id: string, changes: UpdateProfessional, successMessage: string) =>
      save(apiService.patch(`/professionals/${id}`, changes, { successMessage, silent })),
    /** null la quita. Va después de guardar los datos: si falla, lo avisa el formulario. */
    setPhoto: (id: string, photo: Blob | null) => {
      const path = `/professionals/${id}/photo`
      return save(photo ? apiService.put(path, photo, { silent: true }) : apiService.delete(path, { silent: true }))
    },
    addTimeOff: (id: string, values: { startAt: Date; endAt: Date; reason: string | null }) =>
      save(apiService.post(`/professionals/${id}/time-off`, values, { successMessage: 'Guardamos la ausencia.' })),
    removeTimeOff: (id: string, timeOffId: string) =>
      save(apiService.delete(`/professionals/${id}/time-off/${timeOffId}`, { successMessage: 'Quitamos la ausencia.' })),
  }
}
