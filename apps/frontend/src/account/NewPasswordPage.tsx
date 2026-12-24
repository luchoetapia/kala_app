import { useNavigate, useSearchParams } from 'react-router'
import { Button } from '../common/components/Button.tsx'
import { Heading } from '../common/components/Heading.tsx'
import { useSubmit } from '../common/helpers/useSubmit.ts'
import { apiService } from '../common/services/apiService.ts'
import { AccountPage } from './components/AccountPage.tsx'
import { NewPasswordFields } from './components/NewPasswordFields.tsx'

/** Acá llega el enlace del email para cambiar la contraseña. */
export function NewPasswordPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const token = params.get('token')

  const { sending, onSubmit } = useSubmit(async ({ password }) => {
    await apiService.post(
      '/api/auth/reset-password',
      { token, newPassword: password },
      { successMessage: 'Listo, cambiaste tu contraseña. Ya podés ingresar.' },
    )
    await navigate('/ingresar', { replace: true })
  })

  if (!token) {
    return (
      <AccountPage title="El enlace ya no sirve">
        <Heading as="h1" size="page">
          El enlace ya no sirve
        </Heading>
        <p className="text-[19px] leading-normal text-muted">Venció o ya lo usaste. Pedí uno nuevo y te llega al email.</p>
        <Button size="lg" to="/recuperar-clave">
          Pedir otro enlace
        </Button>
      </AccountPage>
    )
  }

  return (
    <AccountPage title="Contraseña nueva">
      <Heading as="h1" size="page">
        Elegí una contraseña nueva
      </Heading>
      <form onSubmit={onSubmit} className="flex flex-col gap-5">
        <NewPasswordFields label="Contraseña nueva" />
        <Button type="submit" size="lg" disabled={sending}>
          {sending ? 'Guardando…' : 'Guardar'}
        </Button>
      </form>
    </AccountPage>
  )
}
