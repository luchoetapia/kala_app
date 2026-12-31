import type { AppointmentStatus, PhotoKind } from '@kala_app/shared'
import { dayOf, formatDay } from '../../common/helpers/calendar.ts'
import { formatDate, formatList, formatTime } from '../../common/helpers/format.ts'
import { timeOffDates } from '../professionals/timeOffLabel.ts'
import { hoursLabel } from './agenda.ts'
import type { Appointment, Conflict, Member } from './useAppointments.ts'

export const STATUS_LABELS: Record<AppointmentStatus, string> = {
  pending: 'Sin confirmar',
  confirmed: 'Confirmado',
  completed: 'Completado',
  cancelled: 'Cancelado',
  absent: 'No vino',
}

export const PHOTO_LABELS: Record<PhotoKind, string> = { before: 'Antes', after: 'Después', other: 'Foto' }

/** Una suelta no lleva etiqueta: para quien no hace comparaciones sería ruido. */
export const photoTag = (kind: PhotoKind) => (kind === 'other' ? null : PHOTO_LABELS[kind])

/** Para los lectores de pantalla: "la foto", o "la foto: antes". */
export const photoName = (kind: PhotoKind) => (kind === 'other' ? 'la foto' : `la foto: ${PHOTO_LABELS[kind].toLowerCase()}`)

/** Cómo se ve en la agenda: con el color del negocio, lleno si ya se hizo y en el borde si está confirmado. */
export const STATUS_LOOKS: Record<AppointmentStatus, string> = {
  pending: 'border-dashed border-gray bg-white',
  confirmed: 'border-2 border-brand-edge bg-[#ededed]',
  completed: 'border-brand-edge bg-brand text-on-brand',
  cancelled: 'border-line bg-white text-gray',
  absent: 'border-line bg-white text-gray',
}

/** En la agenda, lo confirmado se da por entendido. */
export const statusNote = (status: AppointmentStatus) => (status === 'confirmed' ? null : STATUS_LABELS[status])

export const clientName = ({ client }: { client: { name: string } | null }) => client?.name ?? 'Sin cliente'

export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

/** Color, corte y brushing */
export const servicesLabel = (names: string[]) => formatList(names.map((name, i) => (i ? lowerFirst(name) : name)))

export const timesLabel = ({ startAt, endAt }: { startAt: string; endAt: string }, timeZone: string) =>
  `${formatTime(new Date(startAt), timeZone)} a ${formatTime(new Date(endAt), timeZone)}`

/** Martes 5 de enero, de 10:00 a 12:45 */
export const whenLabel = (appointment: { startAt: string; endAt: string }, timeZone: string) =>
  `${capitalize(formatDate(new Date(appointment.startAt), timeZone, 'long'))}, de ${timesLabel(appointment, timeZone)}`

export const failedPhotosLabel = (failed: number) =>
  `Guardamos el trabajo, pero no pudimos subir ${failed === 1 ? 'una foto' : `${failed} fotos`}. Sumala${failed === 1 ? '' : 's'} de nuevo desde Editar trabajo.`

/** julieta-sosa-2027-01-05: sin tildes ni símbolos, para que sirva en cualquier equipo. */
export const photoFileName = (name: string, startAt: string, timeZone: string) =>
  `${name} ${dayOf(new Date(startAt), timeZone)}`
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-/, '')

type Photo = { id: string; kind: PhotoKind; url: string | null }

/** El enlace para guardarla, como julieta-sosa-2027-01-05-1-antes.jpg. El número distingue a las del mismo tipo. */
export function photoDownloadUrl(photos: Photo[], { id, kind, url }: Photo, fileName: string) {
  if (!url) return undefined
  const position = photos.findIndex((photo) => photo.id === id) + 1
  const type = PHOTO_LABELS[kind].normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const extension = new URL(url).pathname.split('.').pop()
  // `download` es de Supabase: sin eso el navegador abre la foto en vez de guardarla.
  return `${url}&download=${fileName}-${position}-${type}.${extension}`
}

/** Del 28 de diciembre al 3 de enero */
export function weekLabel(monday: string, sunday: string) {
  const sameMonth = monday.slice(0, 7) === sunday.slice(0, 7)
  return `Del ${sameMonth ? Number(monday.slice(8)) : formatDay(monday, 'yearless')} al ${formatDay(sunday, 'yearless')}`
}

export function originLabel({ source, createdAt, createdByName }: Appointment, timeZone: string) {
  const date = formatDate(new Date(createdAt), timeZone, 'yearless')
  if (source === 'online') return `Se reservó online el ${date}.`
  const by = createdByName ? `Lo cargó ${createdByName}` : 'Se cargó'
  if (source === 'walk_in') return `Atención sin turno previo. ${by} el ${date}.`
  return `${by} el ${date}, desde ${source === 'ai' ? 'el asistente' : 'el panel'}.`
}

/** Un choque con la agenda, explicado. */
export function conflictLabel(conflict: Conflict, name: string, member: Member | undefined, day: string, timeZone: string) {
  const times = timesLabel(conflict, timeZone)
  if (conflict.type === 'overlap') {
    return { title: `${name} ya tiene un turno`, detail: `${conflict.clientName ?? 'Sin cliente'}, de ${times}.` }
  }
  if (conflict.type === 'time_off') {
    const dates = timeOffDates({ id: '', reason: null, ...conflict }, timeZone)
    return { title: `${name} no está`, detail: `Ausente ${dates}.${conflict.reason ? ` Motivo: ${conflict.reason}.` : ''}` }
  }
  const hours = member && hoursLabel(member, day)
  const weekday = formatDay(day, 'day').split(' ')[0]
  return {
    title: hours === 'No atiende' ? `${name} no atiende los ${weekday.replace(/o$/, 'os')}` : `Queda fuera del horario de ${name}`,
    detail: `Sería de ${times}.${hours && hours !== 'No atiende' ? ` Atiende ${lowerFirst(hours)}.` : ''}`,
  }
}
