import { type AlertLevel, alertService } from './alertService.ts'

const BASE_URL: string = import.meta.env?.VITE_API_URL ?? ''
const TIMEOUT_MS = 15000

export class ApiError extends Error {
  /** El `code` de la API, o `network`, `timeout`, `invalid_response` y `unknown`. */
  readonly code: string
  /** 0 si no hubo respuesta. */
  readonly status: number
  /** El cuerpo de la respuesta, por ejemplo `limit` y `max` en `limit_reached`. */
  readonly details: unknown

  constructor(code: string, status = 0, details?: unknown) {
    super(code)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.details = details
  }
}

type Notice = { level: AlertLevel; message: string }

const NOTICES: Record<string, Notice> = {
  network: { level: 'error', message: 'No pudimos conectarnos. Revisá tu conexión e intentá de nuevo.' },
  timeout: { level: 'error', message: 'La respuesta tardó demasiado. Intentá de nuevo.' },
  bad_request: { level: 'error', message: 'Hay datos que no son válidos. Revisalos e intentá de nuevo.' },
  unauthenticated: { level: 'warning', message: 'Tu sesión venció. Volvé a ingresar.' },
  no_business: { level: 'warning', message: 'Todavía no formás parte de ningún negocio.' },
  read_only: { level: 'warning', message: 'Tu plan venció: podés ver tus datos, pero no modificarlos.' },
  professional_inactive: {
    level: 'warning',
    message: 'Tu ficha está inactiva: podés ver tus datos, pero no cargar nada nuevo.',
  },
  owner_only: { level: 'warning', message: 'Solo quien administra el negocio puede hacer este cambio.' },
  not_found: { level: 'error', message: 'No encontramos lo que buscás. Puede que ya no exista.' },
  limit_reached: { level: 'warning', message: 'Llegaste al límite de tu plan.' },
  too_many_requests: { level: 'warning', message: 'Hiciste demasiados intentos. Esperá un momento y probá de nuevo.' },
  INVALID_EMAIL: { level: 'error', message: 'Ese email no es válido. Revisalo e intentá de nuevo.' },
  INVALID_TOKEN: { level: 'error', message: 'El enlace ya no sirve. Pedí uno nuevo.' },
  INVALID_BUSINESS: { level: 'error', message: 'Hay datos del negocio que no son válidos. Revisalos.' },
  PROVIDER_NOT_FOUND: { level: 'info', message: 'Esa forma de ingresar todavía no está disponible. Usá tu email.' },
  YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_ORGANIZATION: {
    level: 'info',
    message: 'Todavía no abrimos el alta de negocios. Escribinos y te avisamos.',
  },
  YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS: { level: 'warning', message: 'Ya tenés un negocio creado.' },
  terms_outdated: { level: 'warning', message: 'Los términos cambiaron. Recargá la página para ver los nuevos.' },
  already_has_user: { level: 'warning', message: 'Este profesional ya tiene un usuario.' },
  user_taken: { level: 'warning', message: 'Ese usuario ya es de otro profesional.' },
  already_invited: { level: 'warning', message: 'Ese email ya tiene una invitación pendiente para otro profesional.' },
  field_in_use: { level: 'warning', message: 'Ya hay clientes con ese dato. Podés desactivar el campo, pero no borrarlo ni quitar lo elegido.' },
  client_has_history: { level: 'warning', message: 'Este cliente ya tiene turnos: podés archivarlo, pero no borrarlo.' },
  client_unavailable: { level: 'warning', message: 'Ese cliente está archivado o ya no existe.' },
  service_unavailable: { level: 'warning', message: 'Ese servicio está desactivado o ya no existe.' },
  professional_unavailable: { level: 'warning', message: 'Ese profesional está inactivo o ya no existe.' },
  appointment_closed: { level: 'warning', message: 'Este turno ya está cerrado. Para editarlo, primero volvé a confirmarlo.' },
  invalid_status_change: { level: 'warning', message: 'El turno cambió de estado. Actualizá la página e intentá de nuevo.' },
  too_many_photos: { level: 'warning', message: 'Cada turno admite hasta 20 fotos.' },
  expense_closed: { level: 'warning', message: 'Este gasto ya se pagó o se anuló. Actualizá la página para verlo como quedó.' },
  category_unavailable: { level: 'warning', message: 'Esa categoría está desactivada o ya no existe.' },
  category_protected: { level: 'warning', message: 'Insumos no se puede cambiar: la usan las compras.' },
  product_in_use: { level: 'warning', message: 'Este insumo ya tiene movimientos: podés desactivarlo, pero no borrarlo.' },
  product_unavailable: { level: 'warning', message: 'Ese insumo está desactivado o ya no existe.' },
  movement_closed: { level: 'warning', message: 'Esa pérdida ya se anuló.' },
  purchase_closed: { level: 'warning', message: 'Esa compra ya se anuló.' },
  expense_from_purchase: { level: 'warning', message: 'Este gasto viene de una compra. Para cambiarlo, anulá la compra.' },
  not_your_appointment: { level: 'warning', message: 'Solo podés modificar tus propios turnos.' },
  needs_confirmation: { level: 'warning', message: 'Ese horario no está libre.' },
  feature_not_available: { level: 'info', message: 'Tu plan no incluye esta herramienta.' },
}

const DEFAULT_NOTICE: Notice = { level: 'error', message: 'Algo salió mal. Intentá de nuevo en un rato.' }

// El pedido pudo haber llegado: repetirlo a ciegas duplicaría un turno o un cobro.
const UNCERTAIN_NOTICE: Notice = {
  level: 'warning',
  message: 'La respuesta tardó demasiado. Antes de repetirlo, fijate si el cambio se guardó.',
}

function getNotice(error: unknown, method: string): Notice {
  if (!(error instanceof ApiError)) return DEFAULT_NOTICE
  if (error.code === 'timeout' && method !== 'GET') return UNCERTAIN_NOTICE
  return NOTICES[error.code] ?? DEFAULT_NOTICE
}

type Options = {
  /** Se muestra como alerta de éxito. */
  successMessage?: string
  /** No muestra alertas de error, de ninguno o solo de esos `code`: la pantalla se encarga. El error se lanza igual. */
  silent?: boolean | readonly string[]
  timeoutMs?: number
  /** Para cancelar el pedido; cancelarlo no muestra alertas. */
  signal?: AbortSignal
}

async function send(method: string, path: string, body: unknown, { timeoutMs = TIMEOUT_MS, signal }: Options) {
  const timeout = AbortSignal.timeout(timeoutMs)
  let response: Response
  let text: string
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      credentials: 'include',
      headers: body === undefined ? undefined : { 'Content-Type': body instanceof Blob ? body.type : 'application/json' },
      body: body instanceof Blob ? body : JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    })
    text = await response.text()
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ApiError(timeout.aborted ? 'timeout' : 'network')
  }

  let data
  try {
    data = text ? JSON.parse(text) : undefined
  } catch {
    throw new ApiError('invalid_response', response.status)
  }
  if (response.status === 429) throw new ApiError('too_many_requests', 429, data)
  if (!response.ok) throw new ApiError(data?.code ?? 'unknown', response.status, data)
  return data
}

async function request<T>(method: string, path: string, body: unknown, options: Options = {}): Promise<T> {
  try {
    const data = await send(method, path, body, options)
    if (options.successMessage) alertService.success(options.successMessage)
    return data
  } catch (error) {
    const { silent } = options
    const handledByScreen = Array.isArray(silent) ? error instanceof ApiError && silent.includes(error.code) : silent
    if (!handledByScreen && !options.signal?.aborted) {
      const { level, message } = getNotice(error, method)
      alertService[level](message)
    }
    throw error
  }
}

export const apiService = {
  get: <T>(path: string, options?: Options) => request<T>('GET', path, undefined, options),
  post: <T>(path: string, body?: unknown, options?: Options) => request<T>('POST', path, body, options),
  put: <T>(path: string, body?: unknown, options?: Options) => request<T>('PUT', path, body, options),
  patch: <T>(path: string, body?: unknown, options?: Options) => request<T>('PATCH', path, body, options),
  delete: <T>(path: string, options?: Options) => request<T>('DELETE', path, undefined, options),
}
