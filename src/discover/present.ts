import { MOODS, NO_INTERESTS, nounFor } from '#/catalogue/vocabulary'
import type { Catalogue, Creator, PlacedWork } from '#/catalogue/catalogue'
import type { Medium } from '#/catalogue/vocabulary'
import { recommend, sharedWords, varied } from '#/taste/recommend'
import type { Moment, Pick } from '#/taste/recommend'
import { DID, capital, listed, reasonText } from '#/taste/wording'
import type { Taste, TasteEvent, TasteEventType } from '#/taste/taste'

export const TABS = [
  'For you',
  'Music',
  'Drawings',
  'Paintings',
  'Photography',
  'Film',
  'Fashion',
] as const

export type Tab = (typeof TABS)[number]

export const TAB_MEDIUM: Record<Exclude<Tab, 'For you'>, Medium> = {
  Music: 'music',
  Drawings: 'drawings',
  Paintings: 'paintings',
  Photography: 'photography',
  Film: 'film',
  Fashion: 'fashion',
}

export const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

export const fieldOf = (creator: Creator) => capital(creator.medium)

export const kindLine = (creator: Creator) =>
  `${fieldOf(creator)}, ${creator.place}${creator.sample ? ', sample' : ', creator'}`

export const isSample = (creator: Creator) => creator.sample === true

export function searchCreators(catalogue: Catalogue, query: string): Creator[] {
  const wanted = plain(query.trim())
  if (!wanted) return []
  return catalogue.creators.filter((creator) =>
    plain(
      [
        creator.name,
        creator.medium,
        creator.place,
        creator.genre,
        creator.mood,
        creator.language ?? '',
        ...creator.works.map((work) => work.title),
      ].join(' '),
    ).includes(wanted),
  )
}

export function tasteText(
  words: readonly string[],
  wrap: (word: string) => string = (word) => word,
): string {
  const moods = words.filter((word) =>
    (MOODS as readonly string[]).includes(word),
  )
  const nouns = words
    .filter((word) => !moods.includes(word))
    .map((word) => nounFor(word))
  const mood = moods.length
    ? [`${moods.map((word) => wrap(word)).join(', ')} work`]
    : []
  return listed([...new Set([...nouns, ...mood])])
}

export function strongestOf(events: readonly TasteEvent[]): TasteEvent {
  const weights: Record<TasteEventType, number> = {
    skip: -1,
    open: 0,
    play: 1,
    finish: 2,
    repeat: 3,
    like: 4,
  }
  return events.reduce((top, event) =>
    weights[event.type] >= weights[top.type] ? event : top,
  )
}

export function openTaste(
  catalogue: Catalogue,
  taste: Taste,
  moment: Moment,
  source: Creator,
  medium: Medium | null,
): Pick[] {
  const events = taste.events.filter((event) => event.creatorId === source.id)
  const opened: Taste = {
    events:
      events.length > 0
        ? events
        : [
            {
              type: 'open',
              creatorId: source.id,
              workId: source.works[0].id,
              at: moment.now,
            },
          ],
    interests: NO_INTERESTS,
  }
  return recommend(catalogue, opened, moment, medium).filter(
    ({ reason }) => reason.because === source.id,
  )
}

export function becauseSources(taste: Taste): string[] {
  const seen = new Map<string, number>()
  for (const event of taste.events) {
    const latest = seen.get(event.creatorId) ?? 0
    if (event.at > latest) seen.set(event.creatorId, event.at)
  }
  return [...seen]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([creatorId]) => creatorId)
}

export function forYouView(catalogue: Catalogue, taste: Taste, moment: Moment) {
  const ranked = recommend(catalogue, taste, moment)
  const lead = varied(ranked, 7, 2)
  const tastes = sharedWords(ranked.slice(0, 12), 4, ['genre', 'mood'])
  const shown = new Set(lead.map(({ creator }) => creator.id))
  const picks = new Map(ranked.map((pick) => [pick.creator.id, pick]))
  const sources = becauseSources(taste)
  return {
    ranked,
    lead,
    tastes,
    picks,
    sources,
    shown,
  }
}

export function becauseSectionView(
  catalogue: Catalogue,
  taste: Taste,
  moment: Moment,
  sourceId: string,
  shown: Set<string>,
) {
  const source = catalogue.creatorById.get(sourceId)
  if (!source) return null
  const events = taste.events.filter((event) => event.creatorId === sourceId)
  if (events.length === 0) return null
  const strongest = strongestOf(events)
  const work = catalogue.workById.get(strongest.workId) ?? source.works[0]
  const onlyMusic = source.medium === 'music'
  const matches = openTaste(
    catalogue,
    taste,
    moment,
    source,
    onlyMusic ? 'music' : null,
  )
  const chosen = matches
    .filter(
      ({ creator }) =>
        onlyMusic || (creator.medium !== 'music' && !shown.has(creator.id)),
    )
    .slice(0, onlyMusic ? 9 : 6)
  if (chosen.length < 3) return null
  const words = sharedWords(
    chosen.map((pick) => pick),
    2,
    ['genre', 'mood'],
  )
  const heading = `Because you ${DID[strongest.type]}`
  const note = `${words.length ? `${capital(tasteText(words))}, close` : 'Close'} to ${source.name}.`
  if (onlyMusic) {
    for (const { creator } of chosen) shown.add(creator.id)
    const songs = [
      ...chosen.map(({ creator }) => creator.works[0]),
      ...chosen.flatMap(({ creator }) => creator.works.slice(1)),
    ].slice(0, 12)
    return { source, work, heading, note, songs, layout: 'rail' as const }
  }
  for (const { creator } of chosen) shown.add(creator.id)
  const pieces = chosen.map(({ creator }) => creator.works[0])
  const layout = pieces.length === 5 ? ('spread' as const) : ('row' as const)
  return { source, work, heading, note, pieces, layout }
}

export function musicView(
  catalogue: Catalogue,
  taste: Taste,
  moment: Moment,
  style: string,
) {
  const ranked = recommend(catalogue, taste, moment, 'music')
  const creators = ranked
    .map(({ creator }) => creator)
    .filter((creator) => style === 'all' || creator.genre === style)
  const first = creators.map((creator) => creator.works[0])
  const second = creators.flatMap((creator) => creator.works.slice(1))
  const covers = [...first, ...second].slice(0, 18)
  const genres = [...new Set(catalogue.songs.map((song) => song.creator.genre))]
  const all = [...first, ...second].sort((a, b) =>
    plain(a.title).localeCompare(plain(b.title)),
  )
  const allSongs = all.filter(
    (work): work is PlacedWork & { audio: string; seconds: number } =>
      work.audio !== undefined && work.seconds !== undefined,
  )
  return { covers, genres, all: allSongs }
}

export function artView(
  catalogue: Catalogue,
  taste: Taste,
  moment: Moment,
  medium: Medium,
) {
  const ranked = recommend(catalogue, taste, moment, medium)
  const items = ranked.flatMap(({ creator }) => creator.works)
  return openWide(items)
}

export function openWide(items: readonly PlacedWork[]): PlacedWork[] {
  const wide = items.findIndex((work) => work.width > work.height)
  if (wide < 1) return [...items]
  return [
    items[0]!,
    items[wide]!,
    ...items.filter((_, index) => index !== 0 && index !== wide),
  ]
}

export function rowGroups(
  items: readonly PlacedWork[],
  targets: readonly number[],
): Array<{
  entries: Array<{ work: PlacedWork; ratio: number }>
  total: number
}> {
  const lines: Array<{
    entries: Array<{ work: PlacedWork; ratio: number }>
    total: number
  }> = []
  let line: Array<{ work: PlacedWork; ratio: number }> = []
  let sum = 0
  for (const work of items) {
    const ratio = Math.max(work.width / work.height, 0.62)
    line.push({ work, ratio })
    sum += ratio
    const target = targets[lines.length % targets.length] ?? 2
    if (sum >= target) {
      lines.push({ entries: line, total: sum })
      line = []
      sum = 0
    }
  }
  if (line.length > 0) {
    lines.push({ entries: line, total: sum })
  }
  return lines
}

export function pickMap(picks: readonly Pick[]) {
  return new Map(picks.map((pick) => [pick.creator.id, pick]))
}

export function pickReason(
  pick: Pick | undefined,
  taste: Taste,
  catalogue: Catalogue,
) {
  return pick ? reasonText(pick, taste, catalogue) : ''
}
