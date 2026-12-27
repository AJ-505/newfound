import type { FunctionReturnType } from 'convex/server'
import type { api } from '../../convex/_generated/api'
import { SAMPLE_CREATORS } from './catalogue'
import type { CreatorEntry, Work } from './catalogue'
import type { Medium } from './vocabulary'

export type FeedData = FunctionReturnType<typeof api.discover.feed>
type FeedCreator = FeedData['realCreators'][number]
type FeedWork = FeedCreator['works'][number]
type FeedStat = FeedData['stats'][number]

function realWork(work: FeedWork): Work {
  const width = work.width ?? (work.kind === 'film' ? 1280 : 800)
  const height = work.height ?? (work.kind === 'film' ? 720 : 800)
  return {
    id: work.id,
    title: work.title,
    image: work.image ?? undefined,
    audio: work.audio ?? undefined,
    video: work.video ?? undefined,
    width,
    height,
    focus: '50% 50%',
    tone: '#2a2a2e',
    kind: work.kind,
    seconds:
      work.seconds ?? (work.kind === 'song' && work.audio ? 1 : undefined),
    sample: false,
  }
}

function realCreator(
  creator: FeedCreator,
  stats: ReadonlyMap<string, FeedStat>,
): CreatorEntry {
  const counts = stats.get(creator.id)
  return {
    id: creator.id,
    name: creator.name,
    place: creator.place,
    medium: creator.medium as Medium,
    genre: creator.genre,
    mood: creator.mood,
    language: creator.language ?? undefined,
    about: creator.about,
    links: creator.links,
    thanksNote: creator.thanksNote ?? undefined,
    shown: counts?.shown ?? 0,
    finished: counts?.finished ?? 0,
    returned: counts?.returned ?? 0,
    sample: false,
    works: creator.works.map(realWork),
  }
}

function sampleCreator(
  entry: CreatorEntry,
  stats: ReadonlyMap<string, FeedStat>,
): CreatorEntry {
  const counts = stats.get(entry.id)
  const creator: CreatorEntry = {
    ...entry,
    sample: true,
    shown: entry.shown + (counts?.shown ?? 0),
    finished: entry.finished + (counts?.finished ?? 0),
    returned: entry.returned + (counts?.returned ?? 0),
  }
  creator.works = entry.works.map((work) => ({
    ...work,
    kind: work.kind ?? (work.audio ? 'song' : 'picture'),
    sample: true,
  }))
  return creator
}

export function mergeCreators(feed?: FeedData | null): CreatorEntry[] {
  const stats = new Map(
    (feed?.stats ?? []).map((stat) => [stat.creatorId, stat]),
  )
  const real = (feed?.realCreators ?? []).map((creator) =>
    realCreator(creator, stats),
  )
  const samples = SAMPLE_CREATORS.map((entry) => sampleCreator(entry, stats))
  const realIds = new Set(real.map((creator) => creator.id))
  return [...real, ...samples.filter((entry) => !realIds.has(entry.id))]
}
