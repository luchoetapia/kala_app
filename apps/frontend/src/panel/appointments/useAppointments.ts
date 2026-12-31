import type {
  AgendaConflict,
  AppointmentStatus,
  AppointmentView,
  CompleteAppointment,
  CreateAppointment,
  PastWork,
  TeamMember,
  UpdateAppointment,
  WalkIn,
} from '@kala_app/shared'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { addDays } from '../../common/helpers/calendar.ts'
import { toInstant } from '../../common/helpers/format.ts'
import { ApiError, apiService } from '../../common/services/apiService.ts'
import { useStockKey } from '../stock/useStock.ts'
import { usePanel } from '../usePanel.ts'
import type { Photo } from './completion.ts'

/** Como llega por JSON: las fechas son texto. */
export type Json<T> = T extends Date ? string : T extends object ? { [K in keyof T]: Json<T[K]> } : T

export type Appointment = Json<AppointmentView>
export type AppointmentItem = Appointment['items'][number]
export type Work = NonNullable<Appointment['works']>[number]
export type Member = Json<TeamMember>
export type Conflict = Json<AgendaConflict>

// Lleva el negocio: al cambiar de cuenta no se ven los datos de la anterior.
export const useAppointmentsKey = () => ['appointments', usePanel().business.id]

/** Los turnos y el equipo de esa semana, que empieza el lunes. */
export function useWeek(monday: string) {
  const { timezone } = usePanel().business
  const queryKey = [...useAppointmentsKey(), 'week', monday]
  const [from, to] = [monday, addDays(monday, 7)].map((day) => toInstant(day, '00:00', timezone).toISOString())
  const range = `from=${from}&to=${to}`

  const appointments = useQuery({
    queryKey: [...queryKey, 'appointments'],
    queryFn: ({ signal }) => apiService.get<Appointment[]>(`/appointments?${range}`, { signal }),
  })
  const team = useQuery({
    queryKey: [...queryKey, 'team'],
    queryFn: ({ signal }) => apiService.get<Member[]>(`/appointments/team?${range}`, { signal }),
    // Cambia poco: al pasar de semana la agenda conserva sus columnas.
    placeholderData: keepPreviousData,
  })
  return { appointments, team }
}

/** Quienes atienden hoy; para cada profesional, solo su ficha. */
export function useTeam() {
  return useQuery({
    queryKey: [...useAppointmentsKey(), 'team'],
    queryFn({ signal }) {
      const now = Date.now()
      const range = `from=${new Date(now).toISOString()}&to=${new Date(now + 60_000).toISOString()}`
      return apiService.get<Member[]>(`/appointments/team?${range}`, { signal })
    },
  })
}

/** Con lo que ya trajo la agenda, lo muestra mientras pide la versión actual. */
export function useAppointment(id: string, listed?: Appointment) {
  return useQuery({
    queryKey: [...useAppointmentsKey(), 'one', id],
    queryFn: ({ signal }) => apiService.get<Appointment>(`/appointments/${id}`, { signal }),
    placeholderData: listed,
    // Al volver a abrirlo, lo de la agenda es más nuevo que lo que quedaría guardado.
    gcTime: 0,
  })
}

// El choque se muestra en su propia ventana, para poder seguir igual.
const silent = ['needs_confirmation']

/** Con qué choca lo que se quiso guardar; null si falló por otra cosa. */
export const conflictsOf = (error: unknown) =>
  error instanceof ApiError && error.code === 'needs_confirmation' ? (error.details as { conflicts: Conflict[] }).conflicts : null

/** Guardan y actualizan toda la agenda. */
export function useSaveAppointment() {
  const queryClient = useQueryClient()
  const queryKey = useAppointmentsKey()
  const stockKey = useStockKey()

  async function save(request: Promise<Appointment>) {
    const saved = await request
    await queryClient.invalidateQueries({ queryKey })
    return saved
  }

  /** Cuántas fallaron: el trabajo ya quedó guardado. */
  async function uploadPhotos(id: string, workId: string, photos: Photo[]) {
    let failed = 0
    for (const { blob, kind } of photos) {
      if (!blob) continue
      try {
        await apiService.post(`/appointments/${id}/works/${workId}/photos/${kind}`, blob, { silent: true, timeoutMs: 60_000 })
      } catch {
        failed++
      }
    }
    return failed
  }

  return {
    create: (values: CreateAppointment, successMessage: string) =>
      save(apiService.post('/appointments', values, { successMessage, silent })),
    startWalkIn: (values: WalkIn, successMessage: string) =>
      save(apiService.post('/appointments/walk-in', values, { successMessage, silent })),
    /**
     * Completa el turno, o corrige uno ya completado, y después sube las fotos nuevas, agrupadas por un servicio de su
     * trabajo. Devuelve cuántas fallaron: el turno ya quedó guardado.
     */
    async complete(id: string, values: CompleteAppointment, photosByItem: Map<string, Photo[]>) {
      const { works = [] } = await apiService.put<Appointment>(`/appointments/${id}/completion`, values)
      let failed = 0
      for (const [itemId, photos] of photosByItem) {
        failed += await uploadPhotos(id, works.find(({ itemIds }) => itemIds.includes(itemId))!.id, photos)
      }
      await Promise.all([queryKey, stockKey].map((key) => queryClient.invalidateQueries({ queryKey: key })))
      return failed
    },
    /** Suma a la cartera uno de antes, con sus fotos. Devuelve cuántas fallaron. */
    async createPastWork(values: PastWork, photos: Photo[]) {
      const { id, works } = await apiService.post<Appointment>('/works', values)
      const failed = await uploadPhotos(id, works![0].id, photos)
      await queryClient.invalidateQueries({ queryKey })
      return failed
    },
    async removePastWork(id: string, workId: string) {
      await apiService.delete(`/appointments/${id}/works/${workId}`, { successMessage: 'Borraste el trabajo.' })
      await queryClient.invalidateQueries({ queryKey })
    },
    update: (id: string, changes: UpdateAppointment, successMessage?: string) =>
      save(apiService.patch(`/appointments/${id}`, changes, { successMessage, silent })),
    async changeStatus(id: string, status: AppointmentStatus, successMessage: string, confirm = false) {
      const saved = await save(apiService.put(`/appointments/${id}/status`, { status, confirm }, { successMessage, silent }))
      // Al cancelar uno que se había completado, los insumos vuelven al stock.
      await queryClient.invalidateQueries({ queryKey: stockKey })
      return saved
    },
  }
}
