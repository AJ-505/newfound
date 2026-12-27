import sampleCreators from './sample-creators.json'
import type { Medium } from './vocabulary'
import type { ProfileLink } from '../../convex/links'

export type WorkKind = 'picture' | 'song' | 'film'

export interface Work {
  id: string
  title: string
  image?: string
  width: number
  height: number
  focus: string
  tone: string
  audio?: string
  video?: string
  seconds?: number
  kind?: WorkKind
  sample?: boolean
  pictureBy?: string
  pictureUrl?: string
  songTitle?: string
  songArtist?: string
  songCountry?: string
  songUrl?: string
  songLicence?: string
  songLicenceUrl?: string
}

export interface CreatorEntry {
  id: string
  name: string
  place: string
  medium: Medium
  genre: string
  mood: string
  language?: string
  about: string
  links?: ProfileLink[]
  thanksNote?: string
  shown: number
  finished: number
  returned: number
  sample?: boolean
  works: Work[]
}

export interface PlacedWork extends Work {
  creator: Creator
}

export interface Song extends PlacedWork {
  audio: string
  seconds: number
}

export interface Creator extends Omit<CreatorEntry, 'works'> {
  works: [PlacedWork, ...PlacedWork[]]
}

export interface Catalogue {
  creators: Creator[]
  works: PlacedWork[]
  songs: Song[]
  creatorById: ReadonlyMap<string, Creator>
  workById: ReadonlyMap<string, PlacedWork>
}

export const isSong = (work: PlacedWork): work is Song =>
  work.audio !== undefined && work.seconds !== undefined

export const songsOf = (creator: Creator) => creator.works.filter(isSong)

export function buildCatalogue(entries: readonly CreatorEntry[]): Catalogue {
  const creators = entries.filter((entry) => entry.works.length > 0).map(place)
  const works = creators.flatMap((creator) => creator.works)
  return {
    creators,
    works,
    songs: works.filter(isSong),
    creatorById: new Map(creators.map((creator) => [creator.id, creator])),
    workById: new Map(works.map((work) => [work.id, work])),
  }
}

function place(entry: CreatorEntry): Creator {
  const creator = { ...entry } as unknown as Creator
  creator.works = entry.works.map((work) => ({
    ...work,
    creator,
  })) as Creator['works']
  return creator
}

export const SAMPLE_CREATORS = sampleCreators as CreatorEntry[]
