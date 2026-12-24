import type { CSSProperties } from 'react'
import { COLLAPSED_WIDTH, MAX_WIDTH, useSidebarWidth } from '../useSidebarWidth.ts'
import { SidebarContent } from './SidebarContent.tsx'

/** El menú en pantallas grandes: se comprime con el botón y cambia de ancho arrastrando el borde. */
export function Sidebar({ style }: { style: CSSProperties }) {
  const { width, collapsed, dragging, toggle, handleProps } = useSidebarWidth()

  return (
    <aside
      style={{ ...style, width }}
      className={`sticky top-0 z-10 hidden h-dvh flex-none border-r border-line transition-[width] ease-out motion-reduce:transition-none md:block ${dragging ? 'duration-100' : 'duration-300'}`}
    >
      <SidebarContent collapsed={collapsed} onToggle={toggle} />
      <div
        {...handleProps}
        role="separator"
        aria-orientation="vertical"
        aria-label="Ancho del menú"
        aria-valuemin={COLLAPSED_WIDTH}
        aria-valuemax={MAX_WIDTH}
        aria-valuenow={width}
        tabIndex={0}
        className={`absolute inset-y-0 -right-1.5 w-3 cursor-col-resize touch-none select-none after:absolute after:inset-y-0 after:left-1/2 after:w-0.5 after:-translate-x-1/2 after:bg-gray after:transition-opacity after:duration-200 hover:after:opacity-100 focus-visible:outline-none focus-visible:after:opacity-100 ${dragging ? 'after:opacity-100' : 'after:opacity-0'}`}
      />
    </aside>
  )
}
