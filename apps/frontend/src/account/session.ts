import type { Feature } from '@kala_app/shared'
import { type LoaderFunctionArgs, redirect } from 'react-router'
import { ApiError, apiService } from '../common/services/apiService.ts'

export type Business = {
  id: string
  name: string
  /** Con el nombre. */
  logo: string | null
  /** Solo el símbolo. */
  logoSmall: string | null
  primaryColor: string | null
  secondaryColor: string | null
  timezone: string
  role: 'owner' | 'professional'
}

export type Me = {
  user: { name: string; email: string }
  /** Los vigentes: si cambian, vuelve a ser false. */
  termsAccepted: boolean
  businesses: Business[]
  active: {
    businessId: string
    plan: { key: string; fullAccessUntil: string | null; isTrial: boolean } | null
    /** Es profesional y la desactivaron: puede ver, no cargar. */
    isDeactivated: boolean
    access: { features: Feature[]; readOnly: boolean }
  } | null
}

/** Con negocio, a donde se llega siempre después de ingresar; sin negocio, el loader lo manda a crearlo. */
export const HOME = '/panel'

/** Para los enlaces de los emails y de Google o Facebook, que vuelven desde afuera. */
export const absoluteUrl = (path: string) => `${window.location.origin}${path}`

async function getMe(): Promise<Me | null> {
  try {
    return await apiService.get<Me>('/me', { silent: true })
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

/** Ingresar y registrarse: con la sesión abierta no hacen falta. */
export async function guestLoader() {
  // Si la API no responde, el formulario se muestra igual y el aviso sale al enviarlo.
  const me = await getMe().catch(() => null)
  return me && redirect(HOME)
}

/** Crear el negocio: con sesión y sin negocio. */
export async function setupLoader() {
  const me = await getMe()
  if (!me) return redirect('/ingresar')
  // El panel resuelve lo que falte.
  return me.active || !me.termsAccepted ? redirect(HOME) : null
}

/** Aceptar los términos: con sesión y sin haberlos aceptado. */
export async function termsLoader() {
  const me = await getMe()
  if (!me) return redirect('/ingresar')
  return me.termsAccepted ? redirect(HOME) : null
}

/** Todo lo que necesita un negocio. */
export async function businessLoader({ request }: LoaderFunctionArgs) {
  const me = await getMe()
  // Un enlace de verificación vencido vuelve acá con `?error=`: lo explica la pantalla de ingreso.
  if (!me) return redirect(`/ingresar${new URL(request.url).search}`)
  if (!me.termsAccepted) return redirect('/aceptar-terminos')
  return me.active ? me : redirect('/configurar-negocio')
}
