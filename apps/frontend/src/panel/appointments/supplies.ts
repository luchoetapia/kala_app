import type { SupplyInput, SupplyView } from '@kala_app/shared'
import { formatNumber, parseMoney } from '../../common/helpers/format.ts'

/** Un insumo del formulario, ya guardado (`id`) o recién agregado. */
export type SupplyDraft = Omit<SupplyView, 'id' | 'quantity'> & {
  key: string
  id?: string
  /** Lo escrito. */
  quantity: string
}

/** Por envase, primero el que ya está empezado. */
export function startSupply({ id, name, tracking, unit, stock, openCount }: SupplyView['product'], isNew = false): SupplyDraft {
  return {
    key: crypto.randomUUID(),
    product: { id, name, tracking, unit, stock, openCount },
    used: tracking === 'amount' ? null : isNew || openCount <= 0 ? 'new' : 'open',
    isFinished: false,
    quantity: '',
  }
}

export const toSupplyDraft = (saved: SupplyView): SupplyDraft => ({
  ...saved,
  key: saved.id,
  quantity: saved.quantity === null ? '' : formatNumber(saved.quantity),
})

/** Como lo espera la API. */
export const toSupply = ({ id, product, used, isFinished, quantity }: SupplyDraft): SupplyInput =>
  used ? { id, productId: product.id, used, isFinished } : { id, productId: product.id, quantity: parseMoney(quantity) }

export const isMissingQuantity = ({ used, quantity }: SupplyDraft) => !used && !(parseMoney(quantity) > 0)

/** Se terminó uno: quizás abrió otro, si no está anotado ya. */
export const canAddNew = (supply: SupplyDraft, inWork: SupplyDraft[]) =>
  supply.isFinished &&
  !inWork.some((other) => other.key !== supply.key && other.product.id === supply.product.id && other.used === 'new')
