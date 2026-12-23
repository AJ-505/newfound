import { rank } from '../../ranking/rank.mjs'
import type {
  RankedCreator,
  RankResponse,
  TasteField,
} from '../../ranking/rank.mjs'
import type { Catalogue, Creator } from '#/catalogue/catalogue'
import type { Medium } from '#/catalogue/vocabulary'
import type { Taste } from './taste'

export type Pick = RankedCreator<Creator>

export interface Moment {
  now: number
  seed: string
  responses?: readonly RankResponse[]
}

export function recommend(
  catalogue: Catalogue,
  taste: Taste,
  { now, seed, responses }: Moment,
  medium: Medium | null = null,
): Pick[] {
  return rank(catalogue.creators, taste, {
    limit: catalogue.creators.length,
    medium,
    seed,
    now,
    responses,
  })
}

export function sharedWords(
  picks: readonly Pick[],
  count: number,
  fields: readonly ('genre' | 'mood' | 'medium')[],
): string[] {
  const totals = new Map<string, number>()
  for (const { creator, reason } of picks) {
    for (const field of fields) {
      if (!reason.shared.includes(field satisfies TasteField)) continue
      totals.set(creator[field], (totals.get(creator[field]) ?? 0) + 1)
    }
  }
  return [...totals]
    .toSorted((a, b) => b[1] - a[1])
    .slice(0, count)
    .map(([word]) => word)
}

export function varied(
  picks: readonly Pick[],
  count: number,
  perMedium: number,
): Pick[] {
  const used = new Map<string, number>()
  return picks
    .filter(({ creator }) => {
      const total = (used.get(creator.medium) ?? 0) + 1
      used.set(creator.medium, total)
      return total <= perMedium
    })
    .slice(0, count)
}

export function closeTo(
  catalogue: Catalogue,
  source: Creator,
  moment: Moment,
  count: number,
): Creator[] {
  const opened: Taste = {
    events: [
      {
        type: 'open',
        creatorId: source.id,
        workId: source.works[0].id,
        at: moment.now,
      },
    ],
    interests: { medium: [], genre: [], mood: [] },
  }
  return recommend(catalogue, opened, moment)
    .filter(({ reason }) => reason.because === source.id)
    .toSorted((a, b) => b.reason.shared.length - a.reason.shared.length)
    .slice(0, count)
    .map(({ creator }) => creator)
}
