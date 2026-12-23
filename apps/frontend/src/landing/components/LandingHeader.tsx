import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import logoOnDark from '../../assets/logoOnDark.svg'
import { Button } from '../../common/components/Button.tsx'
import { Section } from './Section.tsx'

const links = [
  { label: 'Planes', to: '/#planes' },
  { label: 'Preguntas frecuentes', to: '/preguntas-frecuentes' },
  { label: 'Contacto', to: '/#contacto' },
]

export function LandingHeader() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()

  const renderLinks = (className: string) =>
    links.map(({ label, to }) => (
      <Link
        key={to}
        to={to}
        aria-current={to === pathname ? 'page' : undefined}
        onClick={() => setOpen(false)}
        className={`flex items-center underline-offset-[6px] hover:underline aria-[current=page]:underline aria-[current=page]:decoration-2 ${className}`}
      >
        {label}
      </Link>
    ))

  return (
    <Section as="header" surface="ink" spacing="none">
      <div className="flex items-center justify-between gap-5 pt-6">
        <Link to="/" className="flex min-h-11 items-center">
          <img src={logoOnDark} alt="Cala, ir al inicio" className="h-[30px]" />
        </Link>
        <div className="flex items-center gap-4 text-[17px] md:gap-7">
          <nav aria-label="Principal" className="hidden gap-7 md:flex">
            {renderLinks('min-h-11')}
          </nav>
          <Button
            variant="text"
            size="sm"
            aria-expanded={open}
            aria-controls="menu"
            onClick={() => setOpen(!open)}
            className="md:hidden"
          >
            {open ? 'Cerrar' : 'Menú'}
          </Button>
          <Button variant="outline" size="sm" to="/ingresar">
            Ingresar
          </Button>
        </div>
      </div>
      <nav id="menu" aria-label="Menú" hidden={!open} className="pt-4 md:hidden">
        {renderLinks('min-h-[52px] border-t border-divider text-[19px] font-medium')}
      </nav>
    </Section>
  )
}
