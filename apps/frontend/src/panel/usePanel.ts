import { useRouteLoaderData } from 'react-router'
import type { Me } from '../account/session.ts'

/** La persona y el negocio activo. Solo dentro del panel, donde el loader asegura que hay uno. */
export function usePanel() {
  const { user, businesses, active } = useRouteLoaderData<Me>('panel')!
  return { user, active: active!, business: businesses.find(({ id }) => id === active!.businessId)! }
}
