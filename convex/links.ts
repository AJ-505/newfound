import { ConvexError, v } from 'convex/values'

export const linkKind = v.union(
  v.literal('instagram'),
  v.literal('x'),
  v.literal('audiomack'),
  v.literal('spotify'),
  v.literal('behance'),
  v.literal('site'),
)

export const profileLink = v.object({ kind: linkKind, url: v.string() })

export type LinkKind =
  | 'instagram'
  | 'x'
  | 'audiomack'
  | 'spotify'
  | 'behance'
  | 'site'

export type ProfileLink = { kind: LinkKind; url: string }

export const fillFields = v.object({
  name: v.optional(v.string()),
  place: v.optional(v.string()),
  about: v.optional(v.string()),
  medium: v.optional(v.string()),
  genre: v.optional(v.string()),
  language: v.optional(v.string()),
  links: v.array(profileLink),
})

export type FillFields = {
  name?: string
  place?: string
  about?: string
  medium?: string
  genre?: string
  language?: string
  links: ProfileLink[]
}

export const EMPTY_FIELDS: FillFields = { links: [] }

export const MAX_LINKS = 8
export const MAX_LINK_URL = 300

export function cleanLink(raw: string): string | null {
  const text = raw.trim()
  if (!text) return null
  if (/^[a-z0-9+.-]+:/i.test(text) && !/^[a-z0-9+.-]+:\/\//i.test(text)) {
    return null
  }
  let input = text
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(input)) {
    const slash = input.indexOf('/')
    const hostPart = slash >= 0 ? input.slice(0, slash) : input
    if (!hostPart.includes('.')) return null
    input = `https://${input}`
  }
  let url: URL
  try {
    url = new URL(input)
  } catch {
    return null
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  if (url.username || url.password) return null
  const host = url.hostname.toLowerCase()
  if (!host) return null
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === '[::1]'
  ) {
    return null
  }
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host)
  if (ipv4) {
    const first = Number(ipv4[1])
    const second = Number(ipv4[2])
    if (
      first === 10 ||
      first === 127 ||
      (first === 192 && second === 168) ||
      (first === 169 && second === 254) ||
      (first === 172 && second >= 16 && second <= 31)
    ) {
      return null
    }
  }
  url.hash = ''
  for (const key of [...url.searchParams.keys()]) {
    if (
      key.startsWith('utm_') ||
      key === 'fbclid' ||
      key === 'gclid' ||
      key === 'igshid'
    ) {
      url.searchParams.delete(key)
    }
  }
  url.searchParams.sort()
  const clean = `${url.origin}${url.pathname === '/' ? '' : url.pathname}${url.search}`
  return clean.length > MAX_LINK_URL ? null : clean
}

export function linkKindOf(url: string): LinkKind {
  let host = ''
  try {
    host = new URL(url).hostname.toLowerCase()
  } catch {
    return 'site'
  }
  const on = (domain: string) => host === domain || host.endsWith(`.${domain}`)
  if (on('instagram.com') || on('instagr.am')) return 'instagram'
  if (on('x.com') || on('twitter.com')) return 'x'
  if (on('audiomack.com')) return 'audiomack'
  if (on('spotify.com') || on('spoti.fi')) return 'spotify'
  if (on('behance.net')) return 'behance'
  return 'site'
}

export function cleanLinks(
  values: readonly { kind: string; url: string }[] | undefined,
): ProfileLink[] {
  if (!values) return []
  const seen = new Set<string>()
  const links: ProfileLink[] = []
  for (const item of values) {
    const url = cleanLink(item.url)
    if (!url) throw new ConvexError('Add links that start with https://')
    if (seen.has(url)) continue
    seen.add(url)
    links.push({ kind: linkKindOf(url), url })
  }
  if (links.length > MAX_LINKS) {
    throw new ConvexError(`Add up to ${MAX_LINKS} links`)
  }
  return links
}

export function mergeLinks(
  first: readonly ProfileLink[],
  second: readonly ProfileLink[],
): ProfileLink[] {
  const seen = new Set<string>()
  const links: ProfileLink[] = []
  for (const item of [...first, ...second]) {
    const url = cleanLink(item.url)
    if (!url || seen.has(url)) continue
    seen.add(url)
    links.push({ kind: linkKindOf(url), url })
    if (links.length >= MAX_LINKS) break
  }
  return links
}
