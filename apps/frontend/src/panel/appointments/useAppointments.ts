import type { AgendaConflict, AppointmentStatus, AppointmentView, CreateAppointment, TeamMember, UpdateAppointment } from '@kala_app/shared'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { addDays } from '../../common/helpers/calendar.ts'
import { toInstant } from '../../common/helpers/format.ts'
import { ApiError, apiService } from '../../common/services/apiService.ts'
import { usePanel } from '../usePanel.ts'

/** Como llega por JSON: las fechas son texto. */
type Json<T> = T extends Date ? string : T extends object ? { [K in keyof T]: Json<T[K]> } : T

export type Appointment = Json<AppointmentView>
export type AppointmentItem = Appointment['items'][number]
export type Member = Json<TeamMember>
export type Conflict = Json<AgendaConflict>

// Lleva el negocio: al cambiar de cuenta no se ven los datos de la anterior.
const useAppointmentsKey = () => ['appointments', usePanel().business.id]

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

/** Muestra lo que ya trajo la agenda mientras pide la versión actual. */
export function useAppointment(appointment: Appointment) {
  return useQuery({
    queryKey: [...useAppointmentsKey(), 'one', appointment.id],
    queryFn: ({ signal }) => apiService.get<Appointment>(`/appointments/${appointment.id}`, { signal }),
    placeholderData: appointment,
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

  async function save(request: Promise<Appointment>) {
    const saved = await request
    await queryClient.invalidateQueries({ queryKey })
    return saved
  }

  return {
    create: (values: CreateAppointment, successMessage: string) =>
      save(apiService.post('/appointments', values, { successMessage, silent })),
    update: (id: string, changes: UpdateAppointment, successMessage?: string) =>
      save(apiService.patch(`/appointments/${id}`, changes, { successMessage, silent })),
    changeStatus: (id: string, status: AppointmentStatus, successMessage: string, confirm = false) =>
      save(apiService.put(`/appointments/${id}/status`, { status, confirm }, { successMessage, silent })),
  }
}
