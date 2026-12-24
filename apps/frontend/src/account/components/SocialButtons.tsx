import { Button } from '../../common/components/Button.tsx'
import { apiService } from '../../common/services/apiService.ts'
import { absoluteUrl, HOME } from '../session.ts'

const providers = [
  { id: 'google', name: 'Google' },
  { id: 'facebook', name: 'Facebook' },
]

async function signInWith(provider: string) {
  const { url } = await apiService.post<{ url: string }>('/api/auth/sign-in/social', {
    provider,
    callbackURL: absoluteUrl(HOME),
    errorCallbackURL: absoluteUrl('/ingresar'),
  })
  window.location.assign(url)
}

type Props = {
  label: string
  /** Se consulta al tocar un botón: si devuelve false, no sigue. */
  canContinue?: () => boolean
}

export function SocialButtons({ label, canContinue = () => true }: Props) {
  return (
    <>
      <p className="flex items-center gap-4 text-gray before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
        {label}
      </p>
      <div className="grid grid-cols-2 gap-3">
        {providers.map(({ id, name }) => (
          // apiService ya avisó del error.
          <Button key={id} variant="subtle" onClick={() => canContinue() && signInWith(id).catch(() => {})}>
            {name}
          </Button>
        ))}
      </div>
    </>
  )
}
