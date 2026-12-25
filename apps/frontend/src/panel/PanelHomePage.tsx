import type { Me } from '../account/session.ts'
import { Heading } from '../common/components/Heading.tsx'
import { usePanel } from './usePanel.ts'

const DAY_MS = 24 * 60 * 60 * 1000

function planStatus({ plan, access, isDeactivated }: NonNullable<Me['active']>) {
  if (isDeactivated) return 'Tu ficha está inactiva: podés ver tus datos, pero no cargar nada nuevo.'
  if (access.readOnly) {
    return `${plan?.isTrial ? 'Tu prueba terminó' : 'Tu plan venció'}: podés ver tus datos, pero no cargar nuevos.`
  }
  if (!plan?.isTrial || !plan.fullAccessUntil) return null
  const days = Math.ceil((Date.parse(plan.fullAccessUntil) - Date.now()) / DAY_MS)
  return days === 1 ? 'Te queda 1 día de prueba.' : `Te quedan ${days} días de prueba.`
}

export function PanelHomePage() {
  const { user, business, active } = usePanel()

  return (
    <div className="flex flex-col gap-3">
      <title>{`Inicio · ${business.name}`}</title>
      <Heading as="h1" size="md">
        Hola, {user.name}
      </Heading>
      <p className="text-lg text-muted">{planStatus(active) ?? 'Acá vas a ver el resumen de tu negocio.'}</p>
    </div>
  )
}
