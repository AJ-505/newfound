import type { Catalogue, Creator, PlacedWork } from '#/catalogue/catalogue'
import type { Medium } from '#/catalogue/vocabulary'
import { MEDIA } from '#/catalogue/vocabulary'
import {
  ARTFORM_LABELS,
  artformAliases,
  describePlace,
  foldQuery,
  foldText,
  genreAliases,
  kindAliases,
  languageAliases,
  normalizePhrase,
  wordsOf,
} from './knowledge'
import type { PlaceInfo } from './knowledge'

export type SearchResultKind =
  | 'creator'
  | 'work'
  | 'artform'
  | 'genre'
  | 'city'
  | 'country'

export interface HighlightRange {
  start: number
  end: number
}

interface ResultBase {
  id: string
  quality: number
  score: number
  matchClass: number
  ranges: readonly HighlightRange[]
}

export interface CreatorResult extends ResultBase {
  kind: 'creator'
  creator: Creator
}

export interface WorkResult extends ResultBase {
  kind: 'work'
  work: PlacedWork
  creator: Creator
}

export interface ArtformResult extends ResultBase {
  kind: 'artform'
  artform: Medium
  label: string
  creators: readonly Creator[]
  works: readonly PlacedWork[]
}

export interface GenreResult extends ResultBase {
  kind: 'genre'
  genre: string
  label: string
  mediums: readonly Medium[]
  creators: readonly Creator[]
  works: readonly PlacedWork[]
}

export interface CityResult extends ResultBase {
  kind: 'city'
  city: string
  label: string
  country: string | null
  creators: readonly Creator[]
  works: readonly PlacedWork[]
}

export interface CountryResult extends ResultBase {
  kind: 'country'
  country: string
  label: string
  creators: readonly Creator[]
  works: readonly PlacedWork[]
}

export type SearchResult =
  | CreatorResult
  | WorkResult
  | ArtformResult
  | GenreResult
  | CityResult
  | CountryResult

export type FacetResult =
  | ArtformResult
  | GenreResult
  | CityResult
  | CountryResult

export interface SearchOptions {
  limit?: number
  kinds?: readonly SearchResultKind[]
  recent?: readonly string[]
}

export type SearchGroupKey =
  | 'creators'
  | 'works'
  | 'artforms'
  | 'genres'
  | 'places'

export interface SearchGroup {
  key: SearchGroupKey
  label: string
  bestClass: number
  results: SearchResult[]
}

interface PreparedField {
  text: string
  words: readonly string[]
  joined: string
  initials: string
  weight: number
}

interface IndexedDocBase {
  index: number
  id: string
  tie: string
  fields: readonly PreparedField[]
  primary: PreparedField
  primaryJoined: string
  boost: number
}

interface CreatorDoc extends IndexedDocBase {
  kind: 'creator'
  creator: Creator
}

interface WorkDoc extends IndexedDocBase {
  kind: 'work'
  work: PlacedWork
  creator: Creator
}

interface ArtformDoc extends IndexedDocBase {
  kind: 'artform'
  artform: Medium
  label: string
  creators: readonly Creator[]
  works: readonly PlacedWork[]
}

interface GenreDoc extends IndexedDocBase {
  kind: 'genre'
  genre: string
  label: string
  mediums: readonly Medium[]
  creators: readonly Creator[]
  works: readonly PlacedWork[]
}

interface CityDoc extends IndexedDocBase {
  kind: 'city'
  city: string
  label: string
  country: string | null
  creators: readonly Creator[]
  works: readonly PlacedWork[]
}

interface CountryDoc extends IndexedDocBase {
  kind: 'country'
  country: string
  label: string
  creators: readonly Creator[]
  works: readonly PlacedWork[]
}

type IndexedDoc =
  | CreatorDoc
  | WorkDoc
  | ArtformDoc
  | GenreDoc
  | CityDoc
  | CountryDoc

interface TypoEntry {
  word: string
  doc: number
  weight: number
}

export interface SearchIndex {
  readonly docs: readonly IndexedDoc[]
  readonly typoBuckets: ReadonlyMap<string, readonly TypoEntry[]>
  readonly shortHits: ReadonlyMap<string, readonly number[]>
  readonly words: readonly string[]
  readonly wordPostings: readonly (readonly number[])[]
  readonly strings: readonly string[]
  readonly stringPostings: readonly (readonly number[])[]
  readonly trigramIndex: ReadonlyMap<string, readonly number[]>
  readonly initialsHits: ReadonlyMap<string, readonly number[]>
  readonly shortCache: Map<string, number[]>
}

interface TokenHit {
  weighted: number
  atWordStart: boolean
}

interface ScoredDoc {
  doc: IndexedDoc
  quality: number
  score: number
  matchClass: number
}

const WHOLE = 1
const PREFIX_BASE = 0.72
const PREFIX_SPAN = 0.22
const INCLUDES_BASE = 0.5
const INCLUDES_SPAN = 0.08
const INITIALS_EXACT = 0.88
const INITIALS_PART = 0.78
const JOINED_EXACT = 0.86
const JOINED_PART = 0.66
const TYPO_SCORE = 0.45
const WHOLE_NAME_BONUS = 0.5
const PHRASE_BONUS = 0.15
const WHOLE_NAME_CLASS = 1.5
const WORD_START_CLASS = 0.7
const PARTIAL_CLASS = 0.4
const TYPO_FIELD_MIN_WEIGHT = 0.75
const RECENT_BOOST = 0.1
const RECENT_WINDOW = 20
const DEFAULT_LIMIT = 30

const FILLER_WORDS = new Set([
  'a',
  'an',
  'and',
  'the',
  'of',
  'in',
  'on',
  'at',
  'to',
  'for',
  'with',
  'by',
  'from',
  'or',
])
const LETTER = /\p{L}/u

function countryAliasesFor(country: string): readonly string[] {
  return describePlace(country).countryAliases
}

function cityAliasesFor(cityKey: string): readonly string[] {
  return describePlace(cityKey).cityAliases
}

function prepareField(parts: readonly string[], weight: number): PreparedField {
  const raw = parts.filter((part) => part.trim().length > 0).join(' ')
  const text = foldText(raw)
  const words = wordsOf(text)
  let initials = ''
  if (words.length >= 2 && words.length <= 4) {
    for (const word of words) initials += word.charAt(0)
  }
  return {
    text,
    words,
    joined: words.join(''),
    initials,
    weight,
  }
}

function creatorBoost(creator: Creator): number {
  const signal =
    Math.max(0, creator.shown) +
    Math.max(0, creator.finished) * 2 +
    Math.max(0, creator.returned) * 3
  return 1 + Math.min(0.3, Math.log2(1 + signal) * 0.03)
}

function facetBoost(creators: readonly Creator[]): number {
  return 1 + Math.min(0.25, Math.log2(1 + creators.length) * 0.04)
}

function workKind(work: PlacedWork): 'song' | 'picture' | 'film' {
  if (work.kind) return work.kind
  if (work.audio !== undefined) return 'song'
  if (work.video !== undefined) return 'film'
  return 'picture'
}

function worksOf(creators: readonly Creator[]): PlacedWork[] {
  const works: PlacedWork[] = []
  for (const creator of creators) {
    for (const work of creator.works) works.push(work)
  }
  return works
}

function baseDoc(
  index: number,
  id: string,
  tie: string,
  fields: readonly PreparedField[],
  boost: number,
): IndexedDocBase {
  const primary = fields[0] ?? prepareField([tie], 1)
  return {
    index,
    id,
    tie,
    fields,
    primary,
    primaryJoined: primary.words.join(' '),
    boost,
  }
}

function buildCreatorDoc(
  creator: Creator,
  index: number,
  placeInfo: PlaceInfo,
): CreatorDoc {
  const fields: PreparedField[] = [prepareField([creator.name], 1)]
  if (placeInfo.city) {
    fields.push(prepareField([placeInfo.city, ...placeInfo.cityAliases], 0.85))
  }
  if (placeInfo.country) {
    fields.push(
      prepareField([placeInfo.country, ...placeInfo.countryAliases], 0.8),
    )
  }
  if (ARTFORM_LABELS[creator.medium]) {
    fields.push(
      prepareField([creator.medium, ...artformAliases(creator.medium)], 0.8),
    )
  }
  if (creator.genre.trim()) {
    fields.push(
      prepareField([creator.genre, ...genreAliases(creator.genre)], 0.85),
    )
  }
  if (creator.mood.trim()) {
    fields.push(prepareField([creator.mood], 0.5))
  }
  if (creator.language && creator.language.trim()) {
    fields.push(
      prepareField(
        [creator.language, ...languageAliases(creator.language)],
        0.62,
      ),
    )
  }
  const titles = creator.works.map((work) => work.title)
  if (titles.length > 0) {
    fields.push(prepareField([titles.join(' ')], 0.5))
  }
  if (creator.about.trim()) {
    fields.push(prepareField([creator.about], 0.3))
  }
  return {
    ...baseDoc(
      index,
      `creator:${creator.id}`,
      foldText(creator.name),
      fields,
      creatorBoost(creator),
    ),
    kind: 'creator',
    creator,
  }
}

function buildWorkDoc(
  work: PlacedWork,
  creator: Creator,
  index: number,
  placeInfo: PlaceInfo,
): WorkDoc {
  const kind = workKind(work)
  const fields: PreparedField[] = [
    prepareField([work.title], 1),
    prepareField([creator.name], 0.6),
  ]
  if (ARTFORM_LABELS[creator.medium]) {
    fields.push(
      prepareField([creator.medium, ...artformAliases(creator.medium)], 0.7),
    )
  }
  if (creator.genre.trim()) {
    fields.push(
      prepareField([creator.genre, ...genreAliases(creator.genre)], 0.75),
    )
  }
  fields.push(prepareField([kind, ...kindAliases(kind)], 0.65))
  if (placeInfo.city) {
    fields.push(prepareField([placeInfo.city, ...placeInfo.cityAliases], 0.55))
  }
  if (placeInfo.country) {
    fields.push(
      prepareField([placeInfo.country, ...placeInfo.countryAliases], 0.55),
    )
  }
  if (creator.language && creator.language.trim()) {
    fields.push(
      prepareField(
        [creator.language, ...languageAliases(creator.language)],
        0.5,
      ),
    )
  }
  return {
    ...baseDoc(
      index,
      `work:${work.id}`,
      foldText(work.title),
      fields,
      creatorBoost(creator),
    ),
    kind: 'work',
    work,
    creator,
  }
}

interface GenreGroup {
  genre: string
  genres: Set<string>
  label: string
  mediums: Set<Medium>
  creators: Creator[]
}

interface CityGroup {
  city: string
  cityKey: string
  country: string | null
  countryKey: string | null
  creators: Creator[]
}

interface CountryGroup {
  country: string
  countryKey: string
  creators: Creator[]
}

export function createSearchIndex(catalogue: Catalogue): SearchIndex {
  const docs: IndexedDoc[] = []
  const placeCache = new Map<string, PlaceInfo>()
  const placeOf = (place: string): PlaceInfo => {
    const cached = placeCache.get(place)
    if (cached) return cached
    const info = describePlace(place)
    placeCache.set(place, info)
    return info
  }

  const orderedCreators = [...catalogue.creators].sort(
    (left, right) =>
      creatorBoost(right) - creatorBoost(left) ||
      left.name.localeCompare(right.name),
  )

  const artformGroups = new Map<Medium, Creator[]>()
  for (const medium of MEDIA) artformGroups.set(medium, [])
  const genreGroups = new Map<string, GenreGroup>()
  const cityGroups = new Map<string, CityGroup>()
  const countryGroups = new Map<string, CountryGroup>()

  for (const creator of orderedCreators) {
    const info = placeOf(creator.place)
    const artformList = artformGroups.get(creator.medium)
    if (artformList) artformList.push(creator)

    const genreKey = normalizePhrase(creator.genre)
    if (genreKey) {
      let group = genreGroups.get(genreKey)
      if (!group) {
        group = {
          genre: creator.genre.trim(),
          genres: new Set([creator.genre.trim()]),
          label: creator.genre.trim(),
          mediums: new Set(),
          creators: [],
        }
        genreGroups.set(genreKey, group)
      }
      group.genres.add(creator.genre.trim())
      group.mediums.add(creator.medium)
      group.creators.push(creator)
    }

    if (info.city && info.cityKey) {
      const groupKey = `${info.cityKey}|${info.countryKey ?? ''}`
      let group = cityGroups.get(groupKey)
      if (!group) {
        group = {
          city: info.city,
          cityKey: info.cityKey,
          country: info.country,
          countryKey: info.countryKey,
          creators: [],
        }
        cityGroups.set(groupKey, group)
      }
      group.creators.push(creator)
    }

    if (info.country && info.countryKey) {
      let group = countryGroups.get(info.countryKey)
      if (!group) {
        group = {
          country: info.country,
          countryKey: info.countryKey,
          creators: [],
        }
        countryGroups.set(info.countryKey, group)
      }
      group.creators.push(creator)
    }
  }

  for (const creator of catalogue.creators) {
    const info = placeOf(creator.place)
    docs.push(buildCreatorDoc(creator, docs.length, info))
  }

  for (const creator of catalogue.creators) {
    const info = placeOf(creator.place)
    for (const work of creator.works) {
      docs.push(buildWorkDoc(work, creator, docs.length, info))
    }
  }

  for (const medium of MEDIA) {
    const creators = artformGroups.get(medium) ?? []
    const works = worksOf(creators)
    const label = ARTFORM_LABELS[medium]
    const fields = [prepareField([label], 1)]
    const aliases = artformAliases(medium)
    if (aliases.length > 0) {
      fields.push(prepareField([medium, ...aliases], 0.9))
    }
    const doc: ArtformDoc = {
      ...baseDoc(
        docs.length,
        `artform:${medium}`,
        normalizePhrase(label),
        fields,
        facetBoost(creators),
      ),
      kind: 'artform',
      artform: medium,
      label,
      creators,
      works,
    }
    docs.push(doc)
  }

  const sortedGenres = [...genreGroups.values()].sort((left, right) =>
    left.label.localeCompare(right.label),
  )
  for (const group of sortedGenres) {
    const works = worksOf(group.creators)
    const label = group.label
    const fields = [prepareField([label], 1)]
    const aliases = new Set<string>()
    for (const genre of group.genres) {
      for (const alias of genreAliases(genre)) aliases.add(alias)
    }
    if (aliases.size > 0) {
      fields.push(prepareField([...aliases], 0.9))
    }
    const doc: GenreDoc = {
      ...baseDoc(
        docs.length,
        `genre:${normalizePhrase(label)}`,
        normalizePhrase(label),
        fields,
        facetBoost(group.creators),
      ),
      kind: 'genre',
      genre: label,
      label,
      mediums: [...group.mediums].sort(
        (left, right) => MEDIA.indexOf(left) - MEDIA.indexOf(right),
      ),
      creators: group.creators,
      works,
    }
    docs.push(doc)
  }

  const sortedCities = [...cityGroups.values()].sort(
    (left, right) =>
      right.creators.length - left.creators.length ||
      left.city.localeCompare(right.city),
  )
  for (const group of sortedCities) {
    const works = worksOf(group.creators)
    const fields = [prepareField([group.city], 1)]
    const aliases = cityAliasesFor(group.cityKey)
    if (aliases.length > 0) {
      fields.push(prepareField([...aliases], 0.9))
    }
    const doc: CityDoc = {
      ...baseDoc(
        docs.length,
        `city:${group.cityKey}${group.countryKey ? `:${group.countryKey}` : ''}`,
        group.cityKey,
        fields,
        facetBoost(group.creators),
      ),
      kind: 'city',
      city: group.city,
      label: group.city,
      country: group.country,
      creators: group.creators,
      works,
    }
    docs.push(doc)
  }

  const sortedCountries = [...countryGroups.values()].sort(
    (left, right) =>
      right.creators.length - left.creators.length ||
      left.country.localeCompare(right.country),
  )
  for (const group of sortedCountries) {
    const works = worksOf(group.creators)
    const fields = [prepareField([group.country], 1)]
    const aliases = countryAliasesFor(group.country)
    if (aliases.length > 0) fields.push(prepareField([...aliases], 0.95))
    const doc: CountryDoc = {
      ...baseDoc(
        docs.length,
        `country:${group.countryKey}`,
        group.countryKey,
        fields,
        facetBoost(group.creators),
      ),
      kind: 'country',
      country: group.country,
      label: group.country,
      creators: group.creators,
      works,
    }
    docs.push(doc)
  }

  const structures = buildSearchStructures(docs)
  return { docs, ...structures, shortCache: new Map<string, number[]>() }
}

interface ShortEntry {
  doc: IndexedDoc
  quality: number
  score: number
  matchClass: number
}

interface SearchStructures {
  typoBuckets: ReadonlyMap<string, readonly TypoEntry[]>
  shortHits: ReadonlyMap<string, readonly number[]>
  words: readonly string[]
  wordPostings: readonly (readonly number[])[]
  strings: readonly string[]
  stringPostings: readonly (readonly number[])[]
  trigramIndex: ReadonlyMap<string, readonly number[]>
  initialsHits: ReadonlyMap<string, readonly number[]>
}

function compareShortEntries(left: ShortEntry, right: ShortEntry): number {
  if (left.matchClass !== right.matchClass) {
    return right.matchClass - left.matchClass
  }
  if (left.score !== right.score) return right.score - left.score
  if (left.doc.tie !== right.doc.tie) {
    return left.doc.tie < right.doc.tie ? -1 : 1
  }
  return left.doc.index - right.doc.index
}

function pushPair(
  map: Map<string, number[]>,
  key: string,
  doc: number,
  value: number,
): void {
  let flat = map.get(key)
  if (!flat) {
    flat = []
    map.set(key, flat)
  }
  flat.push(doc, value)
}

function buildSearchStructures(docs: readonly IndexedDoc[]): SearchStructures {
  const wordDocs = new Map<string, number[]>()
  const joinedDocs = new Map<string, number[]>()
  const initialsHits = new Map<string, number[]>()
  const typoBuckets = new Map<string, TypoEntry[]>()
  const shortHits = new Map<string, number[]>()

  const addTypo = (word: string, docIndex: number, weight: number) => {
    if (word.length < 3 || !LETTER.test(word)) return
    const key = word.slice(0, 2)
    let bucket = typoBuckets.get(key)
    if (!bucket) {
      bucket = []
      typoBuckets.set(key, bucket)
    }
    bucket.push({ word, doc: docIndex, weight })
  }

  for (const doc of docs) {
    const shortBest = new Map<string, number>()
    const recordShort = (key: string, weighted: number, atStart: boolean) => {
      const current = shortBest.get(key)
      if (current === undefined) {
        shortBest.set(key, atStart ? weighted : -weighted)
        return
      }
      const currentStart = current > 0
      const currentWeight = currentStart ? current : -current
      const nextWeight = weighted > currentWeight ? weighted : currentWeight
      const nextStart = currentStart || atStart
      shortBest.set(key, nextStart ? nextWeight : -nextWeight)
    }

    for (const field of doc.fields) {
      const weight = field.weight
      for (const word of field.words) {
        pushPair(wordDocs, word, doc.index, weight)
        if (weight >= TYPO_FIELD_MIN_WEIGHT) addTypo(word, doc.index, weight)
        const firstRaw =
          word.length === 1
            ? WHOLE
            : PREFIX_BASE + PREFIX_SPAN * (1 / word.length)
        recordShort(word.slice(0, 1), firstRaw * weight, true)
        if (word.length >= 2) {
          const secondRaw =
            word.length === 2
              ? WHOLE
              : PREFIX_BASE + PREFIX_SPAN * (2 / word.length)
          recordShort(word.slice(0, 2), secondRaw * weight, true)
        }
      }
      if (field.words.length > 1 && field.joined !== field.text) {
        pushPair(joinedDocs, field.joined, doc.index, weight)
        if (weight >= TYPO_FIELD_MIN_WEIGHT) {
          addTypo(field.joined, doc.index, weight)
        }
      }
      const initials = field.initials
      if (initials.length >= 2) {
        const maxSize = initials.length < 4 ? initials.length : 4
        for (let size = 2; size <= maxSize; size += 1) {
          for (let start = 0; start + size <= initials.length; start += 1) {
            const key = initials.slice(start, start + size)
            const raw = initials === key ? INITIALS_EXACT : INITIALS_PART
            const weighted = raw * weight
            if (size === 2) {
              recordShort(key, weighted, false)
            } else {
              pushPair(initialsHits, key, doc.index, weighted)
            }
          }
        }
      }
    }

    for (const [key, encoded] of shortBest) {
      let flat = shortHits.get(key)
      if (!flat) {
        flat = []
        shortHits.set(key, flat)
      }
      const atStart = encoded > 0
      const weighted = atStart ? encoded : -encoded
      flat.push(doc.index, weighted, atStart ? 1 : 0)
    }
  }

  const words = [...wordDocs.keys()].sort()
  const wordPostings = words.map((word) => wordDocs.get(word) ?? [])
  const joinedStrings = [...joinedDocs.keys()].sort()
  const joinedPostings = joinedStrings.map(
    (joined) => joinedDocs.get(joined) ?? [],
  )
  const strings = [...words, ...joinedStrings]
  const stringPostings = [...wordPostings, ...joinedPostings]
  const trigramIndex = new Map<string, number[]>()
  for (let id = 0; id < strings.length; id += 1) {
    const value = strings[id]
    if (!value || value.length < 3) continue
    for (let start = 0; start + 3 <= value.length; start += 1) {
      const key = value.slice(start, start + 3)
      let list = trigramIndex.get(key)
      if (!list) {
        list = []
        trigramIndex.set(key, list)
      }
      if (list[list.length - 1] !== id) list.push(id)
    }
  }
  return {
    typoBuckets,
    shortHits,
    words,
    wordPostings,
    strings,
    stringPostings,
    trigramIndex,
    initialsHits,
  }
}

function sortedShortHits(index: SearchIndex, token: string): readonly number[] {
  const cached = index.shortCache.get(token)
  if (cached) return cached
  const raw = index.shortHits.get(token)
  if (!raw) return []
  const entries: ShortEntry[] = []
  for (let cursor = 0; cursor < raw.length; cursor += 3) {
    const docIndex = raw[cursor]
    const weighted = raw[cursor + 1]
    if (docIndex === undefined || weighted === undefined) continue
    const doc = index.docs[docIndex]
    if (!doc) continue
    const quality =
      doc.primaryJoined === token ? weighted + WHOLE_NAME_BONUS : weighted
    entries.push({
      doc,
      quality,
      score: quality * doc.boost,
      matchClass: classOf(quality),
    })
  }
  entries.sort(compareShortEntries)
  const flat = new Array<number>(entries.length * 3)
  for (let position = 0; position < entries.length; position += 1) {
    const entry = entries[position]
    if (!entry) continue
    flat[position * 3] = entry.doc.index
    flat[position * 3 + 1] =
      entry.doc.primaryJoined === token
        ? entry.quality - WHOLE_NAME_BONUS
        : entry.quality
    flat[position * 3 + 2] = 1
  }
  index.shortCache.set(token, flat)
  return flat
}

function finishQuality(
  doc: IndexedDoc,
  mean: number,
  tokenCount: number,
  queryText: string,
): number {
  const primaryText = doc.primaryJoined
  if (primaryText === queryText) return mean + WHOLE_NAME_BONUS
  if (tokenCount > 1 && primaryText.includes(queryText)) {
    return mean + PHRASE_BONUS
  }
  return mean
}

function classOf(quality: number): number {
  if (quality >= WHOLE_NAME_CLASS) return 3
  if (quality >= WORD_START_CLASS) return 2
  if (quality >= PARTIAL_CLASS) return 1
  return 0
}

function withinOneEditPrefix(
  token: string,
  word: string,
  length: number,
  swapOnly: boolean,
): boolean {
  const tokenLength = token.length
  if (Math.abs(tokenLength - length) > (swapOnly ? 0 : 1)) return false
  let index = 0
  while (
    index < tokenLength &&
    index < length &&
    token.charCodeAt(index) === word.charCodeAt(index)
  ) {
    index += 1
  }
  const leftRest = tokenLength - index
  const rightRest = length - index
  if (leftRest === 0 && rightRest === 0) return true
  if (
    leftRest === rightRest &&
    leftRest >= 2 &&
    token.charCodeAt(index) === word.charCodeAt(index + 1) &&
    token.charCodeAt(index + 1) === word.charCodeAt(index) &&
    token.slice(index + 2) === word.slice(index + 2, length)
  ) {
    return true
  }
  if (swapOnly) return false
  if (leftRest === rightRest) {
    if (leftRest === 1) return true
    return token.slice(index + 1) === word.slice(index + 1, length)
  }
  if (leftRest === rightRest + 1) {
    return token.slice(index + 1) === word.slice(index, length)
  }
  if (rightRest === leftRest + 1) {
    return token.slice(index) === word.slice(index + 1, length)
  }
  return false
}

function addTypoHits(
  index: SearchIndex,
  token: string,
  map: Map<number, TokenHit>,
): void {
  const length = token.length
  if (length < 3 || !LETTER.test(token)) return
  const short = length <= 4
  const minPrefix = short ? length : length - 1
  const first = token.charAt(0)
  const second = token.charAt(1)
  let found = false
  const tryWord = (word: string, doc: number, weight: number): void => {
    if (word.length < minPrefix) return
    let matched = false
    for (let offset = -1; offset <= 1; offset += 1) {
      const prefixLength = length + offset
      if (short && prefixLength < length) continue
      if (prefixLength <= 0 || prefixLength > word.length) continue
      if (
        withinOneEditPrefix(
          token,
          word,
          prefixLength,
          short && prefixLength === length,
        )
      ) {
        matched = true
        break
      }
    }
    if (!matched) return
    found = true
    const weighted = TYPO_SCORE * weight
    const current = map.get(doc)
    if (current === undefined || weighted > current.weighted) {
      map.set(doc, { weighted, atWordStart: false })
    }
  }
  const normalKey = first + second
  const normal = index.typoBuckets.get(normalKey)
  if (normal) {
    for (const entry of normal) tryWord(entry.word, entry.doc, entry.weight)
  }
  if (length > 3 && second !== first) {
    const swapped = index.typoBuckets.get(second + first)
    if (swapped) {
      for (const entry of swapped) {
        tryWord(entry.word, entry.doc, entry.weight)
      }
    }
  }
  if (found) return
  for (const [key, bucket] of index.typoBuckets) {
    if (key.charAt(0) !== first || key === normalKey) continue
    for (const entry of bucket) tryWord(entry.word, entry.doc, entry.weight)
  }
}

function recentBoosts(
  recent: readonly string[] | undefined,
): Map<string, number> {
  const boosts = new Map<string, number>()
  if (!recent) return boosts
  const limit = Math.min(recent.length, RECENT_WINDOW)
  for (let index = 0; index < limit; index += 1) {
    const id = recent[index]
    if (id === undefined || boosts.has(id)) continue
    boosts.set(id, 1 + RECENT_BOOST * (1 - index / RECENT_WINDOW))
  }
  return boosts
}

function selectTokens(tokens: readonly string[]): string[] {
  const hasMeaningful = tokens.some((token) => !FILLER_WORDS.has(token))
  if (!hasMeaningful) return [...tokens]
  return tokens.filter((token) => !FILLER_WORDS.has(token))
}

function before(
  doc: IndexedDoc,
  matchClass: number,
  score: number,
  other: ScoredDoc,
): boolean {
  if (matchClass !== other.matchClass) return matchClass > other.matchClass
  if (score !== other.score) return score > other.score
  if (doc.tie !== other.doc.tie) return doc.tie < other.doc.tie
  return doc.index < other.doc.index
}

function insertScored(
  top: ScoredDoc[],
  doc: IndexedDoc,
  quality: number,
  score: number,
  matchClass: number,
  limit: number,
): void {
  if (limit <= 0) return
  const last = top[top.length - 1]
  if (last && top.length >= limit && !before(doc, matchClass, score, last)) {
    return
  }
  let low = 0
  let high = top.length
  while (low < high) {
    const middle = (low + high) >> 1
    const current = top[middle]
    if (current && before(doc, matchClass, score, current)) {
      high = middle
    } else {
      low = middle + 1
    }
  }
  top.splice(low, 0, { doc, quality, score, matchClass })
  if (top.length > limit) top.length = limit
}

function maxRecentMultiplier(boosts: ReadonlyMap<string, number>): number {
  let maximum = 1
  for (const value of boosts.values()) {
    if (value > maximum) maximum = value
  }
  return maximum
}

function searchShortToken(
  index: SearchIndex,
  token: string,
  kinds: readonly SearchResultKind[] | undefined,
  boosts: ReadonlyMap<string, number>,
  limit: number,
): ScoredDoc[] {
  const flat = sortedShortHits(index, token)
  if (flat.length === 0) return []
  const top: ScoredDoc[] = []
  const withRecents = boosts.size > 0
  const maxMultiplier = withRecents ? maxRecentMultiplier(boosts) : 1
  for (let cursor = 0; cursor < flat.length; cursor += 3) {
    const docIndex = flat[cursor]
    const weighted = flat[cursor + 1]
    if (docIndex === undefined || weighted === undefined) continue
    const doc = index.docs[docIndex]
    if (!doc) continue
    const quality =
      doc.primaryJoined === token ? weighted + WHOLE_NAME_BONUS : weighted
    const matchClass = classOf(quality)
    if (top.length >= limit) {
      if (!withRecents) break
      const last = top[top.length - 1]
      if (last) {
        if (matchClass < last.matchClass) break
        const baseScore = quality * doc.boost
        if (
          matchClass === last.matchClass &&
          baseScore * maxMultiplier < last.score
        ) {
          break
        }
      }
    }
    if (kinds && !kinds.includes(doc.kind)) continue
    if (!withRecents) {
      top.push({ doc, quality, score: quality * doc.boost, matchClass })
      continue
    }
    insertScored(
      top,
      doc,
      quality,
      quality * doc.boost * (boosts.get(doc.id) ?? 1),
      matchClass,
      limit,
    )
  }
  return top
}

function trigramCandidates(
  index: SearchIndex,
  token: string,
): readonly number[] {
  const length = token.length
  if (length < 3) return []
  let result: readonly number[] | null = null
  for (let start = 0; start + 3 <= length; start += 1) {
    const list = index.trigramIndex.get(token.slice(start, start + 3))
    if (!list) return []
    if (result === null) {
      result = list
      continue
    }
    const set = new Set(list)
    result = result.filter((id) => set.has(id))
    if (result.length === 0) return []
  }
  return result ?? []
}

function mergeHit(
  hits: Map<number, TokenHit>,
  doc: number,
  weighted: number,
  atWordStart: boolean,
): void {
  const current = hits.get(doc)
  if (current === undefined) {
    hits.set(doc, { weighted, atWordStart })
    return
  }
  if (weighted > current.weighted) current.weighted = weighted
  if (atWordStart) current.atWordStart = true
}

function tokenHits(index: SearchIndex, token: string): Map<number, TokenHit> {
  const hits = new Map<number, TokenHit>()
  if (token.length <= 2) {
    const flat = index.shortHits.get(token)
    if (!flat) return hits
    for (let cursor = 0; cursor < flat.length; cursor += 3) {
      const doc = flat[cursor]
      const weighted = flat[cursor + 1]
      const flag = flat[cursor + 2]
      if (doc === undefined || weighted === undefined) continue
      mergeHit(hits, doc, weighted, flag === 1)
    }
    return hits
  }
  const words = index.words
  let low = 0
  let high = words.length
  while (low < high) {
    const middle = (low + high) >> 1
    const word = words[middle]
    if (word !== undefined && word < token) low = middle + 1
    else high = middle
  }
  for (let wordIndex = low; wordIndex < words.length; wordIndex += 1) {
    const word = words[wordIndex]
    if (!word || !word.startsWith(token)) break
    const raw =
      word === token
        ? WHOLE
        : PREFIX_BASE + PREFIX_SPAN * (token.length / word.length)
    const flat = index.wordPostings[wordIndex]
    if (!flat) continue
    for (let cursor = 0; cursor < flat.length; cursor += 2) {
      const doc = flat[cursor]
      const weight = flat[cursor + 1]
      if (doc === undefined || weight === undefined) continue
      mergeHit(hits, doc, raw * weight, true)
    }
  }
  const candidates = trigramCandidates(index, token)
  for (const id of candidates) {
    const value = index.strings[id]
    if (value === undefined || !value.includes(token)) continue
    const isWord = id < words.length
    if (!isWord && token.length < 4) continue
    const raw = isWord
      ? INCLUDES_BASE + INCLUDES_SPAN * (token.length / value.length)
      : value === token
        ? JOINED_EXACT
        : JOINED_PART
    const flat = index.stringPostings[id]
    if (!flat) continue
    for (let cursor = 0; cursor < flat.length; cursor += 2) {
      const doc = flat[cursor]
      const weight = flat[cursor + 1]
      if (doc === undefined || weight === undefined) continue
      mergeHit(hits, doc, raw * weight, false)
    }
  }
  if (token.length <= 4) {
    const flat = index.initialsHits.get(token)
    if (flat) {
      for (let cursor = 0; cursor < flat.length; cursor += 2) {
        const doc = flat[cursor]
        const weighted = flat[cursor + 1]
        if (doc === undefined || weighted === undefined) continue
        mergeHit(hits, doc, weighted, false)
      }
    }
  }
  return hits
}

function topFromMaps(
  index: SearchIndex,
  maps: readonly Map<number, TokenHit>[],
  queryText: string,
  boosts: ReadonlyMap<string, number>,
  kinds: readonly SearchResultKind[] | undefined,
  limit: number,
  trackStrong: boolean,
): { top: ScoredDoc[]; strong: boolean } {
  const top: ScoredDoc[] = []
  let smallest: Map<number, TokenHit> | undefined
  for (const map of maps) {
    if (map.size === 0) return { top, strong: false }
    if (!smallest || map.size < smallest.size) smallest = map
  }
  if (!smallest) return { top, strong: false }
  const tokenCount = maps.length
  let strong = false
  for (const docIndex of smallest.keys()) {
    let total = 0
    let allStart = trackStrong
    let valid = true
    for (const map of maps) {
      const hit = map.get(docIndex)
      if (!hit) {
        valid = false
        break
      }
      total += hit.weighted
      if (trackStrong && !hit.atWordStart) allStart = false
    }
    if (!valid) continue
    if (trackStrong && allStart) strong = true
    const doc = index.docs[docIndex]
    if (!doc) continue
    if (kinds && !kinds.includes(doc.kind)) continue
    const quality = finishQuality(
      doc,
      total / tokenCount,
      tokenCount,
      queryText,
    )
    const boost = doc.boost * (boosts.get(doc.id) ?? 1)
    insertScored(top, doc, quality, quality * boost, classOf(quality), limit)
  }
  return { top, strong }
}

export function search(
  index: SearchIndex,
  query: string,
  options?: SearchOptions,
): SearchResult[] {
  const tokens = selectTokens(wordsOf(foldQuery(query)))
  if (tokens.length === 0) return []
  const limit = Math.max(0, options?.limit ?? DEFAULT_LIMIT)
  if (limit === 0) return []
  const boosts = recentBoosts(options?.recent)
  const kinds = options?.kinds
  const onlyToken = tokens.length === 1 ? tokens[0] : undefined
  if (onlyToken !== undefined && onlyToken.length <= 2) {
    return searchShortToken(index, onlyToken, kinds, boosts, limit).map(
      (entry) => toResult(entry, tokens, tokens),
    )
  }
  const queryText = tokens.join(' ')
  const maps = tokens.map((token) => tokenHits(index, token))
  const normal = topFromMaps(index, maps, queryText, boosts, kinds, limit, true)
  if (normal.strong) {
    return normal.top.map((entry) => toResult(entry, tokens, tokens))
  }
  for (let tokenIndex = 0; tokenIndex < tokens.length; tokenIndex += 1) {
    const token = tokens[tokenIndex]
    const map = maps[tokenIndex]
    if (token && map) addTypoHits(index, token, map)
  }
  const withTypos = topFromMaps(
    index,
    maps,
    queryText,
    boosts,
    kinds,
    limit,
    false,
  )
  return withTypos.top.map((entry) => toResult(entry, tokens, tokens))
}

function toResult(
  scored: ScoredDoc,
  tokens: readonly string[],
  rawTokens: readonly string[],
): SearchResult {
  const { doc, quality, score, matchClass } = scored
  const ranges = highlightRanges(doc.primary.text, tokens, rawTokens)
  const base = { id: doc.id, quality, score, matchClass, ranges }
  switch (doc.kind) {
    case 'creator':
      return { ...base, kind: 'creator', creator: doc.creator }
    case 'work':
      return {
        ...base,
        kind: 'work',
        work: doc.work,
        creator: doc.creator,
      }
    case 'artform':
      return {
        ...base,
        kind: 'artform',
        artform: doc.artform,
        label: doc.label,
        creators: doc.creators,
        works: doc.works,
      }
    case 'genre':
      return {
        ...base,
        kind: 'genre',
        genre: doc.genre,
        label: doc.label,
        mediums: doc.mediums,
        creators: doc.creators,
        works: doc.works,
      }
    case 'city':
      return {
        ...base,
        kind: 'city',
        city: doc.city,
        label: doc.label,
        country: doc.country,
        creators: doc.creators,
        works: doc.works,
      }
    case 'country':
      return {
        ...base,
        kind: 'country',
        country: doc.country,
        label: doc.label,
        creators: doc.creators,
        works: doc.works,
      }
  }
}

function highlightRanges(
  text: string,
  tokens: readonly string[],
  rawTokens: readonly string[],
): HighlightRange[] {
  const needles = new Set<string>()
  for (const token of tokens) if (token.length > 0) needles.add(token)
  for (const token of rawTokens) if (token.length > 0) needles.add(token)
  const ranges: HighlightRange[] = []
  for (const needle of needles) {
    let from = 0
    while (from <= text.length - needle.length) {
      const found = text.indexOf(needle, from)
      if (found === -1) break
      ranges.push({ start: found, end: found + needle.length })
      from = found + needle.length
    }
  }
  ranges.sort((left, right) => left.start - right.start || left.end - right.end)
  const merged: HighlightRange[] = []
  for (const range of ranges) {
    const last = merged[merged.length - 1]
    if (last && range.start <= last.end) {
      if (range.end > last.end)
        merged[merged.length - 1] = { start: last.start, end: range.end }
    } else {
      merged.push(range)
    }
  }
  return merged
}

const INDEX_CACHE = new WeakMap<Catalogue, SearchIndex>()

export function indexFor(catalogue: Catalogue): SearchIndex {
  const cached = INDEX_CACHE.get(catalogue)
  if (cached) return cached
  const built = createSearchIndex(catalogue)
  INDEX_CACHE.set(catalogue, built)
  return built
}

export function searchCatalogue(
  catalogue: Catalogue,
  query: string,
  options?: SearchOptions,
): SearchResult[] {
  return search(indexFor(catalogue), query, options)
}

const GROUP_DEFS: ReadonlyArray<{
  key: SearchGroupKey
  label: string
  kinds: readonly SearchResultKind[]
}> = [
  { key: 'creators', label: 'Creators', kinds: ['creator'] },
  { key: 'works', label: 'Works', kinds: ['work'] },
  { key: 'artforms', label: 'Art forms', kinds: ['artform'] },
  { key: 'genres', label: 'Styles', kinds: ['genre'] },
  { key: 'places', label: 'Places', kinds: ['city', 'country'] },
]

export function groupResults(results: readonly SearchResult[]): SearchGroup[] {
  const groups: Array<SearchGroup & { order: number }> = []
  for (const [order, def] of GROUP_DEFS.entries()) {
    const matched = results.filter((result) => def.kinds.includes(result.kind))
    if (matched.length === 0) continue
    let bestClass = 0
    for (const result of matched) {
      if (result.matchClass > bestClass) bestClass = result.matchClass
    }
    groups.push({
      key: def.key,
      label: def.label,
      bestClass,
      results: matched,
      order,
    })
  }
  groups.sort(
    (left, right) =>
      right.bestClass - left.bestClass || left.order - right.order,
  )
  return groups.map(({ key, label, bestClass, results: items }) => ({
    key,
    label,
    bestClass,
    results: items,
  }))
}

export function artformFacets(catalogue: Catalogue): ArtformResult[] {
  const results: ArtformResult[] = []
  for (const doc of indexFor(catalogue).docs) {
    if (doc.kind !== 'artform') continue
    results.push({
      id: doc.id,
      kind: 'artform',
      quality: 0,
      score: 0,
      matchClass: 0,
      ranges: [],
      artform: doc.artform,
      label: doc.label,
      creators: doc.creators,
      works: doc.works,
    })
  }
  return results
}

export function membersOfFacet(facet: FacetResult): SearchResult[] {
  const results: SearchResult[] = []
  for (const creator of facet.creators) {
    results.push({
      id: `creator:${creator.id}`,
      kind: 'creator',
      quality: 0,
      score: 0,
      matchClass: 0,
      ranges: [],
      creator,
    })
  }
  for (const work of facet.works) {
    results.push({
      id: `work:${work.id}`,
      kind: 'work',
      quality: 0,
      score: 0,
      matchClass: 0,
      ranges: [],
      work,
      creator: work.creator,
    })
  }
  return results
}

export function isFacetResult(result: SearchResult): result is FacetResult {
  return (
    result.kind === 'artform' ||
    result.kind === 'genre' ||
    result.kind === 'city' ||
    result.kind === 'country'
  )
}

export function resultLabel(result: SearchResult): string {
  switch (result.kind) {
    case 'creator':
      return result.creator.name
    case 'work':
      return result.work.title
    default:
      return result.label
  }
}
