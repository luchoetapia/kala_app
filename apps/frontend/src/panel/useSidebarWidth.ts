import { type KeyboardEvent, type PointerEvent, useEffect, useState } from 'react'

export const COLLAPSED_WIDTH = 80
// El texto más largo del menú entra completo.
export const MIN_WIDTH = 232
export const MAX_WIDTH = 360

// Al arrastrar por debajo de este punto se comprime.
const COLLAPSE_AT = 160
const KEY_STEP = 16
const STORAGE_KEY = 'cala.sidebar'

type Size = { width: number; collapsed: boolean }

const clamp = (width: number) => Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, width))

function readSaved(): Size {
  try {
    const { width, collapsed } = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '')
    if (Number.isFinite(width)) return { width: clamp(width), collapsed: collapsed === true }
  } catch {
    // Sin nada guardado, o con el almacenamiento bloqueado.
  }
  return { width: 256, collapsed: false }
}

/** El ancho del menú y cómo se cambia. Se recuerda en el navegador. */
export function useSidebarWidth() {
  const [size, setSize] = useState(readSaved)
  const [dragging, setDragging] = useState(false)
  const { width, collapsed } = size

  useEffect(() => {
    if (dragging) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(size))
    } catch {
      // Si no se puede guardar, el menú funciona igual.
    }
  }, [size, dragging])

  /** Comprimido conserva el ancho que tenía, para volver a ese al extenderlo. */
  const resizeTo = (next: number) =>
    setSize(next < COLLAPSE_AT ? { width, collapsed: true } : { width: clamp(next), collapsed: false })

  function onKeyDown(event: KeyboardEvent) {
    const next = {
      ArrowLeft: collapsed || width === MIN_WIDTH ? 0 : width - KEY_STEP,
      ArrowRight: collapsed ? width : width + KEY_STEP,
      Home: 0,
      End: MAX_WIDTH,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    resizeTo(next)
  }

  return {
    width: collapsed ? COLLAPSED_WIDTH : width,
    collapsed,
    dragging,
    toggle: () => setSize({ width, collapsed: !collapsed }),
    handleProps: {
      onKeyDown,
      onPointerDown: (event: PointerEvent) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        setDragging(true)
      },
      // El menú empieza en el borde izquierdo: la posición del puntero es el ancho.
      onPointerMove: (event: PointerEvent) => dragging && resizeTo(event.clientX),
      onLostPointerCapture: () => setDragging(false),
    },
  }
}
