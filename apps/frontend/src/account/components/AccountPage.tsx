import type { ReactNode } from 'react'
import { Link } from 'react-router'
import logoOnLight from '../../assets/logoOnLight.svg'

const widths = {
  sm: 'max-w-[420px] justify-center',
  md: 'max-w-[480px] justify-center',
  lg: 'max-w-[560px]',
  xl: 'max-w-[1152px] justify-center',
}

const asideSurfaces = {
  ink: 'surface-ink flex flex-col justify-center gap-10 py-14 lg:gap-14 lg:px-18 lg:py-20',
  mist: 'surface-mist py-10 lg:px-14 lg:py-16',
}

type Props = {
  title: string
  children: ReactNode
  width?: keyof typeof widths
  /** Segunda columna; en el celular va abajo. */
  aside?: ReactNode
  asideLabel?: string
  asideSurface?: keyof typeof asideSurfaces
}

export function AccountPage({ title, children, width = 'sm', aside, asideLabel, asideSurface = 'ink' }: Props) {
  return (
    <div className={`grid min-h-dvh ${aside ? 'lg:grid-cols-2' : ''}`}>
      <title>{`${title} · Cala Agenda`}</title>
      <main className="flex min-w-0 flex-col gap-10 px-5 pt-6 pb-14 sm:px-10 lg:px-16">
        <Link to="/" className="flex min-h-11 items-center self-start">
          <img src={logoOnLight} alt="Cala, ir al inicio" className="h-[30px]" />
        </Link>
        <div className={`mx-auto flex w-full flex-1 flex-col gap-7 ${widths[width]}`}>{children}</div>
      </main>
      {aside && (
        <aside aria-label={asideLabel} className={`min-w-0 px-5 sm:px-10 ${asideSurfaces[asideSurface]}`}>
          {aside}
        </aside>
      )}
    </div>
  )
}
