import { TERMS_VERSION } from '@kala_app/shared'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '../common/components/Button.tsx'
import { Heading } from '../common/components/Heading.tsx'
import { useSubmit } from '../common/helpers/useSubmit.ts'
import { apiService } from '../common/services/apiService.ts'
import { AccountPage } from './components/AccountPage.tsx'
import { TermsCheckbox } from './components/TermsCheckbox.tsx'
import { HOME } from './session.ts'

/** Para quien entró sin pasar por la casilla del registro, o si los términos cambiaron. */
export function AcceptTermsPage() {
  const navigate = useNavigate()
  const [accepted, setAccepted] = useState(false)

  const { sending, onSubmit } = useSubmit(async () => {
    await apiService.post('/me/terms', { version: TERMS_VERSION })
    await navigate(HOME, { replace: true })
  })

  return (
    <AccountPage title="Términos y condiciones" width="md">
      <Heading as="h1" size="page">
        Antes de seguir
      </Heading>
      <p className="text-[19px] leading-normal text-muted">
        Para usar Cala necesitamos que leas y aceptes los términos y condiciones.
      </p>
      <form
        onSubmit={onSubmit}
        onChange={(event) => setAccepted(event.currentTarget.matches(':valid'))}
        className="flex flex-col gap-5"
      >
        <TermsCheckbox />
        <Button type="submit" size="lg" disabled={!accepted || sending}>
          {sending ? 'Guardando…' : 'Continuar'}
        </Button>
      </form>
    </AccountPage>
  )
}
