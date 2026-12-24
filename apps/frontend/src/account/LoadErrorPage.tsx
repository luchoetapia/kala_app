import { Button } from '../common/components/Button.tsx'
import { Heading } from '../common/components/Heading.tsx'
import { AccountPage } from './components/AccountPage.tsx'

export function LoadErrorPage() {
  return (
    <AccountPage title="No pudimos cargar la página">
      <Heading as="h1" size="page">
        No pudimos cargar la página
      </Heading>
      <p className="text-[19px] leading-normal text-muted">Revisá tu conexión e intentá de nuevo.</p>
      <Button size="lg" onClick={() => window.location.reload()}>
        Intentar de nuevo
      </Button>
    </AccountPage>
  )
}
