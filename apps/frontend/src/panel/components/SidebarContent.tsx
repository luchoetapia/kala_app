import { Link, useLocation } from 'react-router'
import { Icon } from '../../common/components/Icon.tsx'
import { visibleSections } from '../sections.ts'
import { usePanel } from '../usePanel.ts'
import { BusinessBrand } from './BusinessBrand.tsx'
import { UserMenu } from './UserMenu.tsx'

type Props = {
  /** Solo íconos: los textos se desvanecen, pero siguen para los lectores de pantalla. */
  collapsed?: boolean
  /** Comprime o extiende el menú; en el celular no va. */
  onToggle?: () => void
  onNavigate?: () => void
}

/** Los márgenes dejan cada ícono centrado al comprimir, así nada se mueve de lugar. */
export function SidebarContent({ collapsed = false, onToggle, onNavigate }: Props) {
  const { pathname } = useLocation()
  const sections = visibleSections(usePanel().business.role)
  const current = sections.findIndex(({ path }) => path === pathname)

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* En el cajón del celular, a la derecha va el botón de cerrar. */}
      <div className={`flex h-19 flex-none items-center gap-3 overflow-hidden pl-5 ${onNavigate ? 'pr-16' : 'pr-5'}`}>
        <BusinessBrand collapsed={collapsed} />
      </div>
      <nav aria-label="Secciones" className="flex-1 overflow-x-hidden overflow-y-auto px-4 py-2">
        <ul className="relative flex flex-col gap-1">
          {current >= 0 && (
            // Se desliza hasta la sección elegida: cada una mide 44 px, más 4 de separación.
            <li
              aria-hidden="true"
              style={{ translate: `0 ${current * 48}px` }}
              className="absolute inset-x-0 top-0 h-11 rounded-xl border border-brand-edge bg-brand transition-[translate] duration-300 ease-out motion-reduce:transition-none"
            />
          )}
          {sections.map(({ path, label, icon }, i) => (
            <li key={path} className="relative">
              <Link
                to={path}
                onClick={onNavigate}
                aria-current={i === current ? 'page' : undefined}
                title={collapsed ? label : undefined}
                className={`flex h-11 items-center gap-3 overflow-hidden rounded-xl px-3 font-medium whitespace-nowrap transition-colors duration-200 focus-visible:outline-current motion-reduce:transition-none ${i === current ? 'text-on-brand' : 'hover:bg-current/8'}`}
              >
                <Icon name={icon} />
                <span
                  className={`truncate transition-opacity duration-200 motion-reduce:transition-none ${collapsed ? 'opacity-0' : ''}`}
                >
                  {label}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {onToggle && (
        <div className="px-4 py-2">
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={!collapsed}
            title={collapsed ? 'Extender el menú' : undefined}
            className="flex h-11 w-full cursor-pointer items-center gap-3 overflow-hidden rounded-xl px-3 font-medium whitespace-nowrap transition-colors duration-200 hover:bg-current/8 focus-visible:outline-current motion-reduce:transition-none"
          >
            <Icon
              name="chevronLeft"
              className={`size-6 transition-transform duration-300 motion-reduce:transition-none ${collapsed ? 'rotate-180' : ''}`}
            />
            <span
              className={`transition-opacity duration-200 motion-reduce:transition-none ${collapsed ? 'opacity-0' : ''}`}
            >
              {collapsed ? 'Extender el menú' : 'Comprimir el menú'}
            </span>
          </button>
        </div>
      )}
      <UserMenu collapsed={collapsed} />
    </div>
  )
}
