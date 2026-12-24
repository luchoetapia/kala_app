import { useLoaderData, useNavigate } from 'react-router'
import { AccountPage } from '../account/components/AccountPage.tsx'
import type { Me } from '../account/session.ts'
import { Avatar } from '../common/components/Avatar.tsx'
import { Button } from '../common/components/Button.tsx'
import { Heading } from '../common/components/Heading.tsx'
import { businessColors } from '../common/helpers/color.ts'
import { useSubmit } from '../common/helpers/useSubmit.ts'
import { apiService } from '../common/services/apiService.ts'

const DAY_MS = 24 * 60 * 60 * 1000

function planStatus({ plan, access }: NonNullable<Me['active']>) {
  if (access.readOnly) {
    return `${plan?.isTrial ? 'Tu prueba terminó' : 'Tu plan venció'}: podés ver tus datos, pero no cargar nuevos.`
  }
  if (!plan?.isTrial || !plan.fullAccessUntil) return null
  const days = Math.ceil((Date.parse(plan.fullAccessUntil) - Date.now()) / DAY_MS)
  return days === 1 ? 'Te queda 1 día de prueba.' : `Te quedan ${days} días de prueba.`
}

// Provisoria: la reemplaza el panel cuando exista la agenda.
export function PanelPage() {
  const { businesses, active } = useLoaderData<Me>()
  const navigate = useNavigate()
  const business = businesses.find(({ id }) => id === active?.businessId)
  const status = active && planStatus(active)

  const { sending, onSubmit } = useSubmit(async () => {
    await apiService.post('/api/auth/sign-out', {})
    await navigate('/ingresar')
  })

  if (!business) return null

  return (
    <AccountPage title={business.name} width="md">
      <div
        style={business.primaryColor ? businessColors(business.primaryColor) : undefined}
        className="surface-white flex flex-col gap-5"
      >
        <Avatar name={business.name} />
        <Heading as="h1" size="page">
          {business.name} ya está en Cala
        </Heading>
        <p className="text-[19px] leading-normal text-muted">Tu agenda va a aparecer acá. {status}</p>
      </div>
      <form onSubmit={onSubmit}>
        <Button type="submit" variant="outline" disabled={sending}>
          Cerrar sesión
        </Button>
      </form>
    </AccountPage>
  )
}
