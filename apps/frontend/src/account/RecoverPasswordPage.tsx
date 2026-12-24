import { useState } from 'react'
import { Button } from '../common/components/Button.tsx'
import { Heading } from '../common/components/Heading.tsx'
import { Input } from '../common/components/Input.tsx'
import { useSubmit } from '../common/helpers/useSubmit.ts'
import { apiService } from '../common/services/apiService.ts'
import { AccountPage } from './components/AccountPage.tsx'
import { absoluteUrl } from './session.ts'

export function RecoverPasswordPage() {
  const [sentTo, setSentTo] = useState<string | null>(null)

  const { sending, onSubmit } = useSubmit(async ({ email }) => {
    await apiService.post('/api/auth/request-password-reset', { email, redirectTo: absoluteUrl('/nueva-clave') })
    setSentTo(email)
  })

  return (
    <AccountPage title="Recuperar la contraseña">
      <Heading as="h1" size="page">
        {sentTo ? 'Revisá tu email' : 'Recuperá tu contraseña'}
      </Heading>
      {sentTo ? (
        <p role="status" className="text-[19px] leading-normal text-muted">
          Si <strong className="font-semibold wrap-anywhere text-ink">{sentTo}</strong> tiene una cuenta, te mandamos un
          enlace para elegir una contraseña nueva. Fijate también en correo no deseado.
        </p>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-5">
          <p className="text-[19px] leading-normal text-muted">
            Te mandamos un enlace a tu email para que elijas una nueva.
          </p>
          <Input label="Email" name="email" type="email" autoComplete="email" required />
          <Button type="submit" size="lg" disabled={sending}>
            {sending ? 'Mandando…' : 'Mandarme el enlace'}
          </Button>
        </form>
      )}
      <Button variant="text" to="/ingresar" className="self-start">
        Volver a ingresar
      </Button>
    </AccountPage>
  )
}
