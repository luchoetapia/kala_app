import { useState } from 'react'
import { Navigate, useLocation } from 'react-router'
import { Button } from '../common/components/Button.tsx'
import { Heading } from '../common/components/Heading.tsx'
import { apiService } from '../common/services/apiService.ts'
import { AccountPage } from './components/AccountPage.tsx'
import { absoluteUrl, HOME } from './session.ts'

export function CheckEmailPage() {
  const email: string | undefined = useLocation().state?.email
  const [sending, setSending] = useState(false)

  if (!email) return <Navigate to="/ingresar" replace />

  function resend() {
    setSending(true)
    apiService
      .post(
        '/api/auth/send-verification-email',
        { email, callbackURL: absoluteUrl(HOME) },
        { successMessage: 'Listo, te mandamos otro enlace.' },
      )
      // apiService ya avisó del error.
      .catch(() => {})
      .finally(() => setSending(false))
  }

  return (
    <AccountPage title="Revisá tu email" width="md">
      <Heading as="h1" size="page">
        Revisá tu email
      </Heading>
      <p className="text-[19px] leading-normal text-muted">
        Te mandamos un enlace a <strong className="font-semibold wrap-anywhere text-ink">{email}</strong>. Abrilo para
        activar tu cuenta y configurar tu negocio.
      </p>
      <p className="text-[17px] text-gray">¿No llegó? Fijate en correo no deseado o pedí otro.</p>
      <div className="flex flex-wrap gap-x-5 gap-y-3">
        <Button variant="outline" onClick={resend} disabled={sending}>
          Mandar otro enlace
        </Button>
        <Button variant="text" to="/registro">
          Cambiar el email
        </Button>
      </div>
    </AccountPage>
  )
}
