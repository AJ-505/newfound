import { SAMPLE_CREATORS } from './catalogue'
import type { CreatorEntry, Work, WorkKind } from './catalogue'
import type { Medium } from './vocabulary'

export interface FeedWork {
  id: string
  title: string
  kind: WorkKind
  image: string | null
  audio: string | null
  video: string | null
  width: number | null
  height: number | null
  seconds: number | null
  focus: string
  tone: string
}

export interface FeedCreator {
  id: string
  name: string
  place: string
  medium: string
  genre: string
  mood: string
  language: string | null
  about: string
  works: FeedWork[]
}

export interface FeedStat {
  creatorId: string
  shown: number
  finished: number
  returned: number
}

export interface FeedResponse {
  accountId: string
  creatorId: string
  at: number
  finished: boolean
  returned: boolean
}

export interface FeedEvent {
  creatorId: string
  workId: string | null
  type: string
  at: number
}

export interface FeedData {
  realCreators: FeedCreator[]
  stats: FeedStat[]
  responses: FeedResponse[]
  viewer: {
    accountKey: string | null
    likes: string[]
    interests: {
      medium: string[]
      genre: string[]
      mood: string[]
    }
    events: FeedEvent[]
  }
}

const isKind = (value: string): value is WorkKind =>
  value === 'picture' || value === 'song' || value === 'film'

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
    focus: work.focus,
    tone: work.tone,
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
  const real = (feed?.realCreators ?? [])
    .filter((creator) => creator.works.length > 0)
    .filter((creator) => isKind(creator.works[0]?.kind ?? ''))
    .map((creator) => realCreator(creator, stats))
  const samples = SAMPLE_CREATORS.map((entry) => sampleCreator(entry, stats))
  const realIds = new Set(real.map((creator) => creator.id))
  return [...real, ...samples.filter((entry) => !realIds.has(entry.id))]
}
