import { cleanLink, linkKindOf, MAX_LINKS } from './links'
import type { FillFields } from './links'
import { MEDIA, GENRES } from './vocabulary'

export const CONTEXT_API = 'https://api.context.dev/v1'
export const FILL_RESERVE = 10
export const FILL_TIMEOUT_MS = 30000
export const PENDING_STALE_MS = 60000
export const FILL_DAILY_LIMIT = 20
export const FILL_COST_FALLBACK = 5

export type ContextErrorKind =
  | 'auth'
  | 'usage'
  | 'rate_limit'
  | 'timeout'
  | 'bad'
  | 'server'
  | 'network'

export class ContextDevError extends Error {
  kind: ContextErrorKind
  retryAfter: number | null
  constructor(kind: ContextErrorKind, retryAfter?: number | null) {
    super(kind)
    this.kind = kind
    this.retryAfter = retryAfter ?? null
  }
}

export function fillInstructions() {
  return 'Use only facts stated on the page or its structured metadata. Do not guess. Return null for a fact that is not stated. Name is the public name or stage name. Bio is a short description from the page, not invented. City must be a place. Art form must be one of the listed values or null. Genre is the style named on the page. Links are full http or https URLs that appear on the page, such as social profiles, music pages and the personal site.'
}

export function fillSchema() {
  return {
    type: 'object',
    properties: {
      name: {
        type: ['string', 'null'],
        description: "The creator's public name or stage name.",
      },
      bio: {
        type: ['string', 'null'],
        description:
          'A short public description of the creator, in 1 or 2 sentences, under 60 words.',
      },
      city: {
        type: ['string', 'null'],
        description: 'The city and country where the creator is based.',
      },
      art_form: {
        type: ['string', 'null'],
        enum: [...MEDIA, null],
      },
      genre: {
        type: ['string', 'null'],
        description: 'The style or genre named on the page.',
      },
      language: {
        type: ['string', 'null'],
        description: 'A language named on the page.',
      },
      links: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            url: { type: 'string' },
            label: { type: ['string', 'null'] },
          },
          required: ['url', 'label'],
        },
      },
    },
    required: ['name', 'bio', 'city', 'art_form', 'genre', 'language', 'links'],
  }
}

export function fillRequestBody(url: string) {
  return {
    url,
    formats: { json: true },
    jsonParams: {
      schema: fillSchema(),
      instructions: fillInstructions(),
    },
    timeoutOpts: { milliseconds: FILL_TIMEOUT_MS, behavior: 'fail' },
    tags: ['newfound-profile-fill'],
  }
}

export function errorOf(
  status: number,
  body: unknown,
  retryAfterHeader?: string | null,
) {
  void body
  if (status === 400) return new ContextDevError('bad')
  if (status === 401 || status === 403) return new ContextDevError('auth')
  if (status === 402) return new ContextDevError('usage')
  if (status === 408) return new ContextDevError('timeout')
  if (status === 429) {
    const seconds = Number.parseInt(retryAfterHeader ?? '', 10)
    return new ContextDevError(
      'rate_limit',
      Number.isFinite(seconds) && seconds >= 1 ? seconds : 60,
    )
  }
  if (status >= 500) return new ContextDevError('server')
  if (status >= 200 && status < 300) return null
  return new ContextDevError('server')
}

type Json = Record<string, unknown>

const record = (value: unknown): Json =>
  typeof value === 'object' && value !== null ? (value as Json) : {}

const text = (value: unknown) => {
  if (typeof value !== 'string') return undefined
  const clean = value.replace(/\s+/g, ' ').trim()
  return clean || undefined
}

const cut = (value: string, max: number) => value.slice(0, max).trim()

const cutWord = (value: string, max: number) => {
  if (value.length <= max) return value
  const slice = value.slice(0, max)
  const space = slice.lastIndexOf(' ')
  return (space > max * 0.6 ? slice.slice(0, space) : slice).trim()
}

function pickGenre(medium: string | undefined, raw: string | undefined) {
  if (!medium || !raw) return undefined
  const options = GENRES[medium as keyof typeof GENRES]
  if (!options) return undefined
  if (options.includes(raw)) return raw
  return options.find((option) => raw.includes(option) || option.includes(raw))
}

export function readCredits(
  creditsHeader: string | null,
  body: unknown,
  fallback: number,
) {
  const meta = record(record(body).key_metadata)
  const consumed = meta.credits_consumed
  if (
    typeof consumed === 'number' &&
    Number.isInteger(consumed) &&
    consumed >= 0
  ) {
    return consumed
  }
  const header = Number.parseInt(creditsHeader ?? '', 10)
  if (Number.isFinite(header) && header >= 0) return header
  return fallback
}

export function readFillResponse(
  creditsHeader: string | null,
  body: unknown,
  sourceUrl: string,
): { credits: number; fields: FillFields; found: boolean } {
  const root = record(body)
  const json = record(root.json)
  const credits = readCredits(
    creditsHeader,
    body,
    json.success === true ? FILL_COST_FALLBACK : 1,
  )
  if (json.success !== true) {
    return { credits, fields: { links: [] }, found: false }
  }
  const data = record(json.data)
  const name = text(data.name)
  const city = text(data.city)
  const bio = text(data.bio)
  const artForm = text(data.art_form)
  const rawGenre = text(data.genre)?.toLowerCase()
  const language = text(data.language)
  const medium =
    artForm && (MEDIA as readonly string[]).includes(artForm)
      ? artForm
      : undefined
  const genre = pickGenre(medium, rawGenre)
  const seen = new Set<string>()
  const links: FillFields['links'] = []
  const candidates = Array.isArray(data.links) ? data.links : []
  const rawUrls = [...candidates.map((item) => record(item).url), sourceUrl]
  for (const raw of rawUrls) {
    if (typeof raw !== 'string') continue
    const url = cleanLink(raw)
    if (!url || seen.has(url)) continue
    seen.add(url)
    links.push({ kind: linkKindOf(url), url })
    if (links.length >= MAX_LINKS) break
  }
  const fields: FillFields = {
    ...(name ? { name: cut(name, 80) } : {}),
    ...(city ? { place: cut(city, 60) } : {}),
    ...(bio ? { about: cutWord(bio, 600) } : {}),
    ...(medium ? { medium } : {}),
    ...(genre ? { genre } : {}),
    ...(language ? { language: cut(language, 40) } : {}),
    links,
  }
  const found = Boolean(
    fields.name ||
    fields.place ||
    fields.about ||
    fields.medium ||
    fields.genre ||
    fields.language ||
    fields.links.length > 0,
  )
  return { credits, fields, found }
}
