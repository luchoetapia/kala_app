import { formatDate, formatList, formatMoney } from '../../common/helpers/format.ts'
import type { CompletedWork } from './useWorks.ts'

type Photos = CompletedWork['photos']

/** Las que se ven en la tarjeta: el antes y el después o, si falta alguna de las dos, la primera. */
export function coverPhotos(photos: Photos): Photos {
  const before = photos.find(({ kind }) => kind === 'before')
  const after = photos.find(({ kind }) => kind === 'after')
  return before && after ? [before, after] : photos.slice(0, 1)
}

/** Lo que se cobró por el trabajo. Los precios de otra persona no vienen, así que ahí se aclara que es solo una parte. */
export function chargedLabel({ items, isPast }: Pick<CompletedWork, 'items' | 'isPast'>) {
  const own = items.filter(({ price }) => price !== undefined)
  const priced = own.filter(({ price }) => price !== null)
  // De uno de antes puede no saberse: ya no hay nada que definir.
  if (!own.length || (isPast && !priced.length)) return null
  const amount = priced.length ? formatMoney(priced.reduce((sum, { price }) => sum + price!, 0)) : 'A definir'
  return own.length < items.length ? `Lo tuyo: ${amount}` : amount
}

/** Ana y Beatriz */
export const teamLabel = (items: CompletedWork['items']) =>
  formatList([...new Set(items.map(({ professionalName }) => professionalName.split(' ')[0]))])

/** Ya vienen ordenados: cada mes queda seguido. */
export function byMonth(works: CompletedWork[], timeZone: string) {
  const months: { month: string; works: CompletedWork[] }[] = []
  for (const work of works) {
    const month = formatDate(new Date(work.startAt), timeZone, 'monthYear')
    if (months.at(-1)?.month === month) months.at(-1)!.works.push(work)
    else months.push({ month, works: [work] })
  }
  return months
}
