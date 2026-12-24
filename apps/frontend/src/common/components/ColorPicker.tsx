import { type KeyboardEvent, type PointerEvent, useState } from 'react'
import { type Hsv, hexToHsv, hsvToHex, parseHex } from '../helpers/color.ts'
import { Input } from './Input.tsx'

const STEPS: Record<string, [number, number]> = {
  ArrowLeft: [-0.02, 0],
  ArrowRight: [0.02, 0],
  ArrowUp: [0, 0.02],
  ArrowDown: [0, -0.02],
}

const clamp = (n: number) => Math.max(0, Math.min(1, n))

type Props = {
  /** Color inicial, `#RRGGBB`. Para editar otro color, cambiar la `key`. */
  initial: string
  onChange: (hex: string) => void
}

export function ColorPicker({ initial, onChange }: Props) {
  // El tono se guarda aparte del código: en un gris o un negro se perdería.
  const [hsv, setHsv] = useState(() => hexToHsv(initial))
  const [typed, setTyped] = useState<string | null>(null)
  const [invalid, setInvalid] = useState(false)
  const hex = hsvToHex(hsv)

  function pick(next: Hsv, text: string | null = null) {
    setHsv(next)
    setTyped(text)
    setInvalid(false)
    onChange(hsvToHex(next))
  }

  function pickAt(event: PointerEvent<HTMLButtonElement>) {
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect()
    pick({ h: hsv.h, s: clamp((event.clientX - left) / width), v: clamp(1 - (event.clientY - top) / height) })
  }

  function moveWithArrows(event: KeyboardEvent) {
    const step = STEPS[event.key]
    if (!step) return
    event.preventDefault()
    pick({ h: hsv.h, s: clamp(hsv.s + step[0]), v: clamp(hsv.v + step[1]) })
  }

  function type(text: string) {
    const parsed = parseHex(text)
    // Con 3 caracteres puede estar a mitad de escribir uno de 6: se resuelve al salir del campo.
    if (parsed && text.trim().replace('#', '').length === 6) return pick(hexToHsv(parsed), text)
    setTyped(text)
    setInvalid(false)
  }

  function finishTyping() {
    if (typed === null) return
    const parsed = parseHex(typed)
    if (parsed) pick(hexToHsv(parsed))
    else setInvalid(true)
  }

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-line p-4">
      <button
        type="button"
        aria-label={`Intensidad y luz del color, ${hex}. Movete con las flechas`}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          pickAt(event)
        }}
        onPointerMove={(event) => event.buttons && pickAt(event)}
        onKeyDown={moveWithArrows}
        style={{ backgroundColor: hsvToHex({ h: hsv.h, s: 1, v: 1 }) }}
        className="relative h-[190px] w-full cursor-crosshair touch-none rounded-[10px] bg-[linear-gradient(to_top,#000,transparent),linear-gradient(to_right,#fff,transparent)]"
      >
        <span
          style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, backgroundColor: hex }}
          className="pointer-events-none absolute size-6 -translate-1/2 rounded-full border-3 border-white shadow-[0_1px_4px_rgb(0_0_0/0.6)]"
        />
      </button>
      <input
        type="range"
        min="0"
        max="359"
        aria-label="Tono"
        value={Math.round(hsv.h) % 360}
        onChange={(event) => pick({ ...hsv, h: Number(event.target.value) })}
        className="hue-range my-1 w-full"
      />
      <Input
        label="Código del color"
        value={typed ?? hex}
        onChange={(event) => type(event.target.value)}
        onBlur={finishTyping}
        onFocus={(event) => event.target.select()}
        autoComplete="off"
        spellCheck={false}
        help="Escribí o pegá el de tu marca, por ejemplo #1E4D3B."
        error={
          invalid ? 'Ese código no es válido. Tiene 6 caracteres, con números y letras de la A a la F.' : undefined
        }
      />
    </div>
  )
}
