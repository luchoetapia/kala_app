import type { Business } from '../account/session.ts'
import type { IconName } from '../common/components/Icon.tsx'

export type Section = { path: string; label: string; icon: IconName; ownerOnly?: boolean }

/** El menú del panel, en orden. La primera es la pantalla de inicio. */
export const SECTIONS: Section[] = [
  { path: '/panel', label: 'Inicio', icon: 'home' },
  { path: '/panel/turnos', label: 'Turnos', icon: 'calendar' },
  { path: '/panel/trabajos', label: 'Trabajos realizados', icon: 'work' },
  { path: '/panel/servicios', label: 'Servicios', icon: 'tag' },
  { path: '/panel/insumos', label: 'Stock de insumos', icon: 'box' },
  { path: '/panel/gastos', label: 'Gastos', icon: 'receipt', ownerOnly: true },
  { path: '/panel/clientes', label: 'Clientes', icon: 'clients' },
  { path: '/panel/profesionales', label: 'Profesionales', icon: 'badge', ownerOnly: true },
]

// La API también lo controla: acá solo se ocultan.
export const visibleSections = (role: Business['role']) =>
  SECTIONS.filter(({ ownerOnly }) => !ownerOnly || role === 'owner')
