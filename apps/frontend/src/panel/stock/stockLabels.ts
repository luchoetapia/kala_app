import type { LossReason, MovementView, ProductView, SupplyView } from '@kala_app/shared'
import { formatMoney, formatNumber } from '../../common/helpers/format.ts'

type Counted = Pick<ProductView, 'tracking' | 'unit'>

export const UNIT_NAMES: Record<string, string> = { unidades: 'Unidades', g: 'Gramos', kg: 'Kilos', ml: 'Mililitros', l: 'Litros' }

export const REASON_LABELS: Record<LossReason, string> = {
  broken: 'Se rompió',
  expired: 'Se venció',
  lost: 'Se perdió',
  other: 'Otro',
}

const count = (value: number, one: string, many: string) => `${formatNumber(value)} ${Math.abs(value) === 1 ? one : many}`
const countNew = (value: number) => count(value, 'nuevo', 'nuevos')
const countOpen = (value: number) => count(value, 'empezado', 'empezados')

/** 3 nuevos y 2 empezados, o 1.450 ml */
export function stockLabel({ tracking, unit, stock, openCount }: Counted & Pick<ProductView, 'stock' | 'openCount'>) {
  if (tracking === 'amount') return `${formatNumber(stock)} ${unit}`
  return openCount ? `${countNew(stock)} y ${countOpen(openCount)}` : countNew(stock)
}

export const trackingLabel = ({ tracking, unit }: Counted) =>
  tracking === 'container' ? 'Por envase' : `Por cantidad, en ${(UNIT_NAMES[unit!] ?? unit!).toLowerCase()}`

/** Por envase, el mínimo cuenta solo los nuevos. */
export const minLabel = (product: Counted, stockMin: number) => stockLabel({ ...product, stock: stockMin, openCount: 0 })

/** $8.500, o $9 por ml */
export const costLabel = ({ tracking, unit }: Counted, cost: number) =>
  tracking === 'container' ? formatMoney(cost) : `${formatMoney(cost)} por ${unit === 'unidades' ? 'unidad' : unit}`

/** Lo comprado: 4 envases, o 2.000 ml. Sin unidad es por envase. */
export const boughtLabel = (unit: string | null, quantity: number) =>
  unit === null ? count(quantity, 'envase', 'envases') : `${formatNumber(quantity)} ${unit}`

type Use = Pick<SupplyView, 'used' | 'isFinished' | 'quantity'> & { product: Counted }

/** Cómo se usó en un trabajo: Uno empezado, se terminó, o 60 ml */
export function supplyLabel({ used, isFinished, quantity, product }: Use) {
  if (!used) return `${formatNumber(quantity!)} ${product.unit}`
  const container = used === 'new' ? 'Uno nuevo' : 'Uno empezado'
  if (isFinished) return `${container}, se terminó`
  return used === 'new' ? `${container}, quedó empezado` : container
}

function title({ kind, reason, isReversal }: MovementView) {
  if (kind === 'purchase') return isReversal ? 'Compra anulada' : 'Compra'
  if (kind === 'loss' && isReversal) return 'Pérdida anulada'
  if (kind === 'loss') return reason === 'other' ? 'Pérdida' : `Pérdida: ${REASON_LABELS[reason!].toLowerCase()}`
  if (kind === 'use') return isReversal ? 'Uso corregido' : 'Usado en un trabajo'
  return { initial: 'Carga inicial', adjustment: 'Corrección' }[kind]
}

/** Qué pasó y cuánto cambió: Pérdida: se venció, −1 empezado */
export function movementLine(movement: MovementView, product: Counted) {
  const { kind, quantity, openQuantity, isReversal } = movement
  if (kind === 'initial') {
    return { title: title(movement), change: stockLabel({ ...product, stock: quantity, openCount: openQuantity }) }
  }
  if (kind === 'use' && !isReversal && product.tracking === 'container') {
    const used = quantity ? 'new' : 'open'
    // Uno empezado que no se terminó no cambia el stock.
    const isFinished = quantity + openQuantity < 0
    return { title: title(movement), change: supplyLabel({ used, isFinished, quantity: null, product }) }
  }
  const signed = (value: number, label: string) => (value ? [`${value > 0 ? '+' : ''}${label}`] : [])
  const changes =
    product.tracking === 'amount'
      ? signed(quantity, `${formatNumber(quantity)} ${product.unit}`)
      : [...signed(quantity, countNew(quantity)), ...signed(openQuantity, countOpen(openQuantity))]
  return { title: title(movement), change: changes.join(' y ') || 'Sin cambios' }
}
