import type { ReactNode } from 'react'

/** Una etiqueta corta, como Inactivo. */
export function Badge({ children }: { children: ReactNode }) {
  return <span className="rounded-[7px] border border-gray bg-white px-2 text-sm font-semibold text-graphite">{children}</span>
}
