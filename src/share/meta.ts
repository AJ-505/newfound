import { SAMPLE_CREATORS } from '#/catalogue/catalogue'
import { PREMIUM_MONTHLY, showNaira } from '../../convex/money'
import { SITE_URL } from './links'

const DEFAULT_IMAGE = `${SITE_URL}/og/default.png`
const DEFAULT_TITLE = 'Newfound: New African Music and Art, Found First'
const DEFAULT_DESCRIPTION = `Hear new African music and see new art before everyone else. Free with short ads, or Premium for ${showNaira(PREMIUM_MONTHLY)} a month. Every new creator meets 100 listeners first.`

export interface ShareCard {
  title: string
  description: string
  image: string
  imageWidth: number
  imageHeight: number
  imageAlt: string
  url: string
  type: string
}

const DEFAULT_WIDTH = 1200
const DEFAULT_HEIGHT = 630
const DEFAULT_ALT = 'Newfound: New African music and art, found first.'

const FIELD: Record<string, string> = {
  music: 'Music',
  drawings: 'Drawings',
  paintings: 'Paintings',
  photography: 'Photography',
  film: 'Film',
  fashion: 'Fashion',
}

const absolute = (path: string) =>
  path.startsWith('http://') || path.startsWith('https://')
    ? path
    : `${SITE_URL}${path.startsWith('/') ? '' : '/'}${path}`

const firstSentence = (about: string, name: string) => {
  const clean = about.trim()
  if (!clean) return `Hear ${name} on Newfound before everyone else.`
  if (clean.length <= 140) {
    return `${clean}${/[.!?]$/.test(clean) ? '' : '.'} Hear ${name} free on Newfound.`
  }
  const cut = clean.slice(0, 140)
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '))
  const short = end > 60 ? cut.slice(0, end + 1) : `${cut.trimEnd()}…`
  return `${short} Hear ${name} free on Newfound.`
}

const creatorCard = (data: {
  id: string
  name: string
  place: string
  medium: string
  about: string
  image: string | null
  width?: number | null
  height?: number | null
}): ShareCard => {
  const field = FIELD[data.medium] ?? data.medium
  const hasImage = data.image !== null
  return {
    title: `${data.name}, ${field} in ${data.place} · Newfound`,
    description: firstSentence(data.about, data.name),
    image: hasImage && data.image ? absolute(data.image) : DEFAULT_IMAGE,
    imageWidth: hasImage && data.width ? data.width : DEFAULT_WIDTH,
    imageHeight: hasImage && data.height ? data.height : DEFAULT_HEIGHT,
    imageAlt: `${data.name}, ${field} in ${data.place}, on Newfound`,
    url: `${SITE_URL}/creator/${encodeURIComponent(data.id)}`,
    type: 'profile',
  }
}

const workCard = (data: {
  id: string
  title: string
  kind: string
  image: string | null
  width?: number | null
  height?: number | null
  creatorName: string
}): ShareCard => {
  const timed = data.kind === 'song' || data.kind === 'film'
  const hasImage = data.image !== null
  return {
    title: `${data.title} by ${data.creatorName} · Newfound`,
    description: `${timed ? 'Hear' : 'See'} ${data.title} by ${data.creatorName} on Newfound, free.`,
    image: hasImage && data.image ? absolute(data.image) : DEFAULT_IMAGE,
    imageWidth: hasImage && data.width ? data.width : DEFAULT_WIDTH,
    imageHeight: hasImage && data.height ? data.height : DEFAULT_HEIGHT,
    imageAlt: `${data.title} by ${data.creatorName} on Newfound`,
    url: `${SITE_URL}/work/${encodeURIComponent(data.id)}`,
    type:
      data.kind === 'song'
        ? 'music.song'
        : data.kind === 'film'
          ? 'video.movie'
          : 'article',
  }
}

const giftCard = (data: {
  id: string
  name: string
  image: string | null
  width?: number | null
  height?: number | null
}): ShareCard => {
  const hasImage = data.image !== null
  return {
    title: `Send a gift to ${data.name} · Newfound`,
    description: `Send ${data.name} a cash gift or gift one of their works on Newfound.`,
    image: hasImage && data.image ? absolute(data.image) : DEFAULT_IMAGE,
    imageWidth: hasImage && data.width ? data.width : DEFAULT_WIDTH,
    imageHeight: hasImage && data.height ? data.height : DEFAULT_HEIGHT,
    imageAlt: `Send a gift to ${data.name} on Newfound`,
    url: `${SITE_URL}/gift/to/${encodeURIComponent(data.id)}`,
    type: 'profile',
  }
}

export function defaultGiftCard(): ShareCard {
  return {
    title: 'Send a gift to an African creator · Newfound',
    description:
      'Send a cash gift or gift a work to a favourite African creator. Creators share one gift link with their fans on Newfound.',
    image: DEFAULT_IMAGE,
    imageWidth: DEFAULT_WIDTH,
    imageHeight: DEFAULT_HEIGHT,
    imageAlt: 'Send a gift to a creator on Newfound',
    url: `${SITE_URL}/gift`,
    type: 'website',
  }
}

async function queryConvex<T>(path: string, args: object): Promise<T | null> {
  const url = import.meta.env.VITE_CONVEX_URL as string | undefined
  if (!url) return null
  try {
    const response = await fetch(`${url}/api/query`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ path, args, format: 'json' }),
    })
    if (!response.ok) return null
    const data = (await response.json()) as {
      status?: string
      value?: T | null
    }
    return data.status === 'success' && data.value ? data.value : null
  } catch {
    return null
  }
}

const sampleCreator = (id: string) =>
  SAMPLE_CREATORS.find((creator) => creator.id === id) ?? null

export async function loadCreatorCard(id: string): Promise<ShareCard> {
  const remote = await queryConvex<{
    id: string
    name: string
    place: string
    medium: string
    about: string
    image: string | null
    width: number | null
    height: number | null
  }>('share:creator', { id })
  if (remote) return creatorCard(remote)
  const sample = sampleCreator(id)
  if (sample) {
    return creatorCard({
      id: sample.id,
      name: sample.name,
      place: sample.place,
      medium: sample.medium,
      about: sample.about,
      image: sample.works[0]?.image ?? null,
      width: sample.works[0]?.width ?? null,
      height: sample.works[0]?.height ?? null,
    })
  }
  return defaultCard()
}

export async function loadGiftCard(id: string): Promise<ShareCard> {
  const remote = await queryConvex<{
    id: string
    name: string
    image: string | null
    width: number | null
    height: number | null
  }>('share:creator', { id })
  if (!remote) return defaultGiftCard()
  return giftCard(remote)
}

export async function loadWorkCard(id: string): Promise<ShareCard> {
  const remote = await queryConvex<{
    id: string
    title: string
    kind: string
    image: string | null
    width: number | null
    height: number | null
    creatorName: string
  }>('share:work', { id })
  if (remote) return workCard(remote)
  for (const creator of SAMPLE_CREATORS) {
    const work = creator.works.find((item) => item.id === id)
    if (work) {
      return workCard({
        id: work.id,
        title: work.title,
        kind: work.kind ?? (work.audio ? 'song' : 'picture'),
        image: work.image ?? null,
        width: work.width,
        height: work.height,
        creatorName: creator.name,
      })
    }
  }
  return defaultCard()
}

export function defaultCard(): ShareCard {
  return {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    image: DEFAULT_IMAGE,
    imageWidth: DEFAULT_WIDTH,
    imageHeight: DEFAULT_HEIGHT,
    imageAlt: DEFAULT_ALT,
    url: SITE_URL,
    type: 'website',
  }
}

export function shareHead(card: ShareCard) {
  return {
    meta: [
      { title: card.title },
      { name: 'description', content: card.description },
      { property: 'og:title', content: card.title },
      { property: 'og:description', content: card.description },
      { property: 'og:type', content: card.type },
      { property: 'og:url', content: card.url },
      { property: 'og:image', content: card.image },
      { property: 'og:image:width', content: String(card.imageWidth) },
      { property: 'og:image:height', content: String(card.imageHeight) },
      { property: 'og:image:alt', content: card.imageAlt },
      { property: 'og:site_name', content: 'Newfound' },
      { property: 'og:locale', content: 'en_NG' },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: card.title },
      { name: 'twitter:description', content: card.description },
      { name: 'twitter:image', content: card.image },
    ],
    links: [{ rel: 'canonical', href: card.url }],
  }
}
