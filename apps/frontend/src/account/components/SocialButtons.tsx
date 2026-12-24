import { TERMS_VERSION } from '@kala_app/shared'
import type { RefObject } from 'react'
import { Button } from '../../common/components/Button.tsx'
import { apiService } from '../../common/services/apiService.ts'
import { absoluteUrl, HOME } from '../session.ts'

const providers = [
  { id: 'google', name: 'Google' },
  { id: 'facebook', name: 'Facebook' },
]

async function signInWith(provider: string, termsVersion?: string) {
  const { url } = await apiService.post<{ url: string }>('/api/auth/sign-in/social', {
    provider,
    callbackURL: absoluteUrl(HOME),
    errorCallbackURL: absoluteUrl('/ingresar'),
    additionalData: { termsVersion },
  })
  window.location.assign(url)
}

type Props = {
  label: string
  /** La casilla de los términos: sin tildarla no sigue. Al ingresar no va: si hace falta, se piden después. */
  termsRef?: RefObject<HTMLInputElement | null>
}

export function SocialButtons({ label, termsRef }: Props) {
  function start(provider: string) {
    if (termsRef && !termsRef.current?.reportValidity()) return
    // apiService ya avisó del error.
    signInWith(provider, termsRef && TERMS_VERSION).catch(() => {})
  }

  return (
    <>
      <p className="flex items-center gap-4 text-gray before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
        {label}
      </p>
      <div className="grid grid-cols-2 gap-3">
        {providers.map(({ id, name }) => (
          <Button key={id} variant="subtle" onClick={() => start(id)}>
            {name}
          </Button>
        ))}
      </div>
    </>
  )
}
