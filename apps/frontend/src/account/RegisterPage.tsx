import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from '../common/components/Button.tsx'
import { ChatBubble } from '../common/components/ChatBubble.tsx'
import { Checkbox } from '../common/components/Checkbox.tsx'
import { Heading } from '../common/components/Heading.tsx'
import { Input } from '../common/components/Input.tsx'
import { useSubmit } from '../common/helpers/useSubmit.ts'
import { apiService } from '../common/services/apiService.ts'
import { AccountPage } from './components/AccountPage.tsx'
import { NewPasswordFields } from './components/NewPasswordFields.tsx'
import { SocialButtons } from './components/SocialButtons.tsx'
import { absoluteUrl, HOME } from './session.ts'

export function RegisterPage() {
  const navigate = useNavigate()
  const termsRef = useRef<HTMLInputElement>(null)
  const [complete, setComplete] = useState(false)
  const [invalidEmail, setInvalidEmail] = useState(false)

  const { sending, onSubmit } = useSubmit(async ({ name, email, password }) => {
    // Si el email ya tiene cuenta la respuesta es la misma, y se le avisa solo por email.
    await apiService.post('/api/auth/sign-up/email', { name: name.trim(), email, password, callbackURL: absoluteUrl(HOME) })
    await navigate('/revisa-tu-email', { state: { email } })
  })

  return (
    <AccountPage
      title="Crear una cuenta"
      asideLabel="Ingresar"
      aside={
        <>
          <div className="flex w-full max-w-[500px] flex-col gap-3">
            <ChatBubble direction="sent" size="lg">
              Hola, Joaquín. Te recordamos que mañana a las 15:00 tenés turno. ¡Te esperamos!
            </ChatBubble>
            <ChatBubble direction="received" size="lg">
              Confirmo, ¡gracias!
            </ChatBubble>
          </div>
          <div className="flex flex-col items-start gap-6">
            <Heading as="h2" size="lg">
              Vos atendé. Cala se acuerda.
            </Heading>
            <p className="max-w-[38ch] text-xl leading-[1.45] text-muted">
              ¿Ya tenés cuenta? Ingresá y seguí donde dejaste.
            </p>
            <Button size="lg" variant="outline" to="/ingresar">
              Ingresar
            </Button>
          </div>
        </>
      }
    >
      <Heading as="h1" size="page">
        Creá tu cuenta
      </Heading>
      <form
        onSubmit={onSubmit}
        onChange={(event) => setComplete(event.currentTarget.matches(':valid'))}
        className="flex flex-col gap-5"
      >
        <Input label="Tu nombre" name="name" autoComplete="name" required pattern=".*\S.*" maxLength={80} />
        <Input
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          required
          help="Te mandamos un enlace para confirmarlo."
          error={invalidEmail ? 'Ese email no es válido. Revisalo.' : undefined}
          onChange={(event) => event.target.validity.valid && setInvalidEmail(false)}
          onBlur={(event) => setInvalidEmail(event.target.value !== '' && !event.target.validity.valid)}
        />
        <NewPasswordFields />
        <Checkbox ref={termsRef} required>
          Leí y acepto los{' '}
          <Link to="/terminos-y-condiciones" target="_blank" className="underline underline-offset-4">
            términos y condiciones
          </Link>
        </Checkbox>
        <Button type="submit" size="lg" disabled={!complete || sending}>
          {sending ? 'Creando tu cuenta…' : 'Crear mi cuenta'}
        </Button>
      </form>
      <SocialButtons label="o registrate con" canContinue={() => termsRef.current?.reportValidity() ?? false} />
    </AccountPage>
  )
}
