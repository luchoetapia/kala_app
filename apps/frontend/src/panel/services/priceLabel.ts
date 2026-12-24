import { formatMoney } from '../../common/helpers/format.ts'

export const priceLabel = (price: number | null) => (price === null ? 'A presupuestar' : formatMoney(price))
