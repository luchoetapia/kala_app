import type { CSSProperties } from 'react'

/** Tono de 0 a 360; saturación y brillo de 0 a 1. */
export type Hsv = { h: number; s: number; v: number }

const WHITE = '#FFFFFF'
const INK = '#111111'

/** Los de un negocio que no eligió los suyos. */
export const CALA_COLORS = { primary: INK, secondary: '#F4F4F4' }

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)

export function hsvToHex({ h, s, v }: Hsv): string {
  const channel = (n: number) => {
    const k = (n + h / 60) % 6
    const value = v - v * s * Math.max(0, Math.min(k, 4 - k, 1))
    return Math.round(255 * value).toString(16).padStart(2, '0')
  }
  return `#${channel(5)}${channel(3)}${channel(1)}`.toUpperCase()
}

export function hexToHsv(hex: string): Hsv {
  const [r, g, b] = channels(hex)
  const v = Math.max(r, g, b)
  const delta = v - Math.min(r, g, b)
  if (delta === 0) return { h: 0, s: 0, v }
  const sector = v === r ? (g - b) / delta + 6 : v === g ? (b - r) / delta + 2 : (r - g) / delta + 4
  return { h: (sector % 6) * 60, s: delta / v, v }
}

/** Lo que alguien escribe o pega, con o sin # y de 3 o 6 caracteres; null si no es un color. */
export function parseHex(text: string): string | null {
  const code = text.trim().replace(/^#/, '')
  if (!/^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(code)) return null
  return `#${code.length === 3 ? code.replace(/./g, '$&$&') : code}`.toUpperCase()
}

function contrastWithWhite(hex: string) {
  const [r, g, b] = channels(hex).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05)
}

export const isDark = (hex: string) => contrastWithWhite(hex) >= 4.5

/** Blanco o tinta, el que se lee mejor sobre ese fondo. */
export const textOn = (hex: string) => (isDark(hex) ? WHITE : INK)

/** El menú del panel va con el color secundario. */
export const menuColors = (secondary: string) => ({ backgroundColor: secondary, color: textOn(secondary) })

/** Las variables que esperan las clases `surface-*` para usar el color de un negocio. */
export const businessColors = (hex: string, secondary?: string) =>
  ({
    '--business': hex,
    '--on-business': textOn(hex),
    // Un color claro no se distingue del blanco: el borde va en tinta.
    '--business-edge': contrastWithWhite(hex) >= 3 ? hex : INK,
    // Como texto sobre blanco: si no se lee, va en tinta.
    '--business-text': isDark(hex) ? hex : INK,
    // Con el secundario, los botones y las tarjetas lo usan al pasar el mouse.
    ...(secondary && { '--business-hover': secondary, '--on-business-hover': textOn(secondary) }),
  }) as CSSProperties
