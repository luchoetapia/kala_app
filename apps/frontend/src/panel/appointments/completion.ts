import type { PhotoKind, SupplyView } from '@kala_app/shared'
import { type SupplyDraft, toSupply, toSupplyDraft } from './supplies.ts'

/** Una foto del formulario: ya guardada (`id`) o elegida recién (`blob`). */
export type Photo = { key: string; kind: PhotoKind; url: string | null; id?: string; blob?: Blob }

/** Un trabajo mientras se carga. */
export type Draft = { workId?: string; notes: string; photos: Photo[]; supplies: SupplyDraft[] }

export type Mode = 'together' | 'separate' | 'combined'

/** `groups` dice a qué trabajo va cada servicio, en orden; `drafts` lleva lo de cada trabajo por ese número. */
export type Grouping = { mode: Mode; groups: number[]; drafts: Record<number, Draft> }

type SavedWork = {
  id: string
  notes: string | null
  itemIds: string[]
  photos: { id: string; kind: PhotoKind; url: string | null }[]
  supplies: SupplyView[]
}

const emptyDraft: Draft = { notes: '', photos: [], supplies: [] }
const modeOf = (groups: number[]): Mode => {
  const count = new Set(groups).size
  return count === 1 ? 'together' : count === groups.length ? 'separate' : 'combined'
}

const merge = (a: Draft, b: Draft): Draft => ({
  workId: a.workId ?? b.workId,
  notes: [a.notes, b.notes].filter(Boolean).join('\n'),
  photos: [...a.photos, ...b.photos],
  supplies: [...a.supplies, ...b.supplies],
})

/** Lo guardado, o todo en un solo trabajo. Lo de un servicio que se quitó del turno pasa al primero. */
export function startGrouping(itemIds: string[], works: SavedWork[]): Grouping {
  const kept = works.filter((work) => work.itemIds.length)
  const groups = itemIds.map((id) => Math.max(0, kept.findIndex((work) => work.itemIds.includes(id))))
  const toDraft = ({ id, notes, photos, supplies }: SavedWork): Draft => ({
    workId: id,
    notes: notes ?? '',
    photos: photos.map((photo) => ({ ...photo, key: photo.id })),
    supplies: supplies.map(toSupplyDraft),
  })
  const drafts: Record<number, Draft> = Object.fromEntries(kept.map((work, i) => [i, toDraft(work)]))
  for (const orphan of works.filter((work) => !work.itemIds.length)) {
    drafts[0] = merge(drafts[0] ?? emptyDraft, { ...toDraft(orphan), workId: undefined })
  }
  return { mode: modeOf(groups), groups, drafts }
}

/** Reparte de nuevo sin perder nada: al juntar se suman las notas, las fotos y los insumos; al separar quedan en el del primer servicio. */
export function regroup({ groups: before, drafts }: Grouping, groups: number[], mode: Mode): Grouping {
  const next: Record<number, Draft> = {}
  for (const group of usedGroups(before)) {
    const draft = drafts[group]
    if (!draft) continue
    const target = groups[before.indexOf(group)]
    next[target] = next[target] ? merge(next[target], draft) : draft
  }
  return { mode, groups, drafts: next }
}

export const groupsFor = (mode: Mode, count: number) =>
  Array.from({ length: count }, (_, i) => (mode === 'separate' ? i : mode === 'combined' && i === count - 1 ? 1 : 0))

export const usedGroups = (groups: number[]) => [...new Set(groups)].sort((a, b) => a - b)
export const draftOf = ({ drafts }: Grouping, group: number) => drafts[group] ?? emptyDraft

/** Los trabajos como los espera la API. Las fotos nuevas se suben después. */
export const toWorks = (grouping: Grouping, itemIds: string[]) =>
  usedGroups(grouping.groups).map((group) => {
    const { workId, notes, photos, supplies } = draftOf(grouping, group)
    return {
      id: workId,
      itemIds: itemIds.filter((_, i) => grouping.groups[i] === group),
      notes: notes.trim() || null,
      photoIds: photos.flatMap(({ id }) => id ?? []),
      supplies: supplies.map(toSupply),
    }
  })
