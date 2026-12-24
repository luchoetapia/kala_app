import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Alert } from '../common/components/Alert.tsx'
import { AppointmentList } from '../common/components/AppointmentList.tsx'
import { Button } from '../common/components/Button.tsx'
import { Heading } from '../common/components/Heading.tsx'
import { Input } from '../common/components/Input.tsx'
import { useSubmit } from '../common/helpers/useSubmit.ts'
import { ApiError, apiService } from '../common/services/apiService.ts'
import { AccountPage } from './components/AccountPage.tsx'
import { SocialButtons } from './components/SocialButtons.tsx'
import { absoluteUrl, HOME } from './session.ts'

const EXPIRED_LINK = 'El enlace venció o ya no sirve. Ingresá con tu email y contraseña y, si hace falta, te mandamos otro.'

/** Los `code` de ingresar y los que llegan en `?error=` desde un email, Google o Facebook. */
const ERRORS: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'El email o la contraseña no coinciden. Revisalos e intentá de nuevo.',
  TOKEN_EXPIRED: EXPIRED_LINK,
  INVALID_TOKEN: EXPIRED_LINK,
  account_not_linked: 'Ya hay una cuenta con ese email. Ingresá con tu contraseña.',
  email_not_verified: 'Te mandamos un enlace para confirmar tu email. Abrilo y volvé a ingresar.',
  email_not_found: 'Esa cuenta no comparte su email. Ingresá de otra forma.',
}

const appointments = [
  { time: '09:30', client: 'Valentín Ruiz', service: 'Corte', status: 'Confirmado' },
  { time: '11:00', client: 'Camila Ortiz', service: 'Masaje', status: 'Seña paga' },
  { time: '15:00', client: 'Joaquín Vidal', service: 'Tatuaje', status: 'Confirmado' },
]

export function LoginPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [errorCode, setErrorCode] = useState(params.get('error'))

  const { sending, onSubmit } = useSubmit(async ({ email, password }) => {
    setErrorCode(null)
    try {
      await apiService.post(
        '/api/auth/sign-in/email',
        { email, password, callbackURL: absoluteUrl(HOME) },
        { silent: ['INVALID_EMAIL_OR_PASSWORD', 'EMAIL_NOT_VERIFIED'] },
      )
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      if (error.code === 'INVALID_EMAIL_OR_PASSWORD') return setErrorCode(error.code)
      // La API le vuelve a mandar el enlace.
      if (error.code === 'EMAIL_NOT_VERIFIED') return navigate('/revisa-tu-email', { state: { email } })
      throw error
    }
    await navigate(HOME)
  })

  return (
    <AccountPage
      title="Ingresar"
      asideLabel="Crear una cuenta"
      aside={
        <>
          <div className="flex flex-col items-start gap-6">
            <Heading as="h2" size="lg">
              Que mañana arranque ordenado.
            </Heading>
            <p className="max-w-[38ch] text-xl leading-[1.45] text-muted">
              Creá tu cuenta y juntá turnos, clientes y caja en un solo lugar. La puesta en marcha no tiene costo.
            </p>
            <Button size="lg" to="/registro">
              Crear mi cuenta
            </Button>
          </div>
          <AppointmentList title="Mañana, 3 turnos" appointments={appointments} className="max-w-[460px]" />
        </>
      }
    >
      <Heading as="h1" size="page">
        Hola de nuevo
      </Heading>
      {errorCode && (
        <Alert level={errorCode === 'email_not_verified' ? 'info' : 'error'}>
          {ERRORS[errorCode] ?? 'No pudimos completar el ingreso. Intentá de nuevo.'}
        </Alert>
      )}
      <form onSubmit={onSubmit} className="flex flex-col gap-5">
        <Input label="Email" name="email" type="email" autoComplete="email" required />
        <div className="flex flex-col items-start gap-1">
          <Input
            label="Contraseña"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="w-full"
          />
          <Link to="/recuperar-clave" className="flex min-h-11 items-center underline underline-offset-4">
            Olvidé mi contraseña
          </Link>
        </div>
        <Button type="submit" size="lg" disabled={sending}>
          {sending ? 'Ingresando…' : 'Ingresar'}
        </Button>
      </form>
      <SocialButtons label="o ingresá con" />
    </AccountPage>
  )
}
