import { Outlet, ScrollRestoration } from 'react-router'
import { businessColors, CALA_COLORS, menuColors } from '../common/helpers/color.ts'
import { MobileMenu } from './components/MobileMenu.tsx'
import { Sidebar } from './components/Sidebar.tsx'
import { usePanel } from './usePanel.ts'

export function PanelLayout() {
  const { primaryColor, secondaryColor } = usePanel().business
  const secondary = secondaryColor ?? CALA_COLORS.secondary
  const menuStyle = menuColors(secondary)

  return (
    <div style={businessColors(primaryColor ?? CALA_COLORS.primary, secondary)} className="surface-white min-h-dvh md:flex">
      <Sidebar style={menuStyle} />
      <MobileMenu style={menuStyle} />
      <main className="min-w-0 flex-1 px-5 py-8 sm:px-10 md:py-10">
        <Outlet />
      </main>
      <ScrollRestoration />
    </div>
  )
}
