import { Outlet, ScrollRestoration } from 'react-router'
import logoOnDark from '../assets/logoOnDark.svg'
import { LandingHeader } from './components/LandingHeader.tsx'
import { Section } from './components/Section.tsx'

export function LandingLayout() {
  return (
    <>
      <LandingHeader />
      <main>
        <Outlet />
      </main>
      <Section as="footer" surface="ink" spacing="none">
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 border-t border-divider pt-7 pb-9 text-muted">
          <img src={logoOnDark} alt="Cala" className="h-6" />
          <span>Para negocios que atienden con turno.</span>
        </div>
      </Section>
      <ScrollRestoration />
    </>
  )
}
