export const MEDIA = [
  'music',
  'drawings',
  'paintings',
  'photography',
  'film',
  'fashion',
] as const

export type Medium = (typeof MEDIA)[number]

export const GENRES: Record<Medium, readonly string[]> = {
  music: [
    'highlife',
    'afrobeats',
    'amapiano',
    'gospel',
    'hip hop',
    'juju',
    'fuji',
    'soul',
    'folk',
  ],
  drawings: ['portrait', 'figure', 'ink', 'comic', 'charcoal'],
  paintings: ['portrait', 'abstract', 'landscape', 'daily life'],
  photography: ['street', 'night', 'coast', 'portrait', 'documentary'],
  film: ['drama', 'comedy', 'documentary', 'animation', 'night', 'coast'],
  fashion: ['everyday wear', 'occasion wear', 'beadwork', 'streetwear'],
}

export const MOODS = ['warm', 'calm', 'bold', 'restless', 'tender'] as const

export const INTEREST_FIELDS = ['medium', 'genre', 'mood'] as const
export type InterestField = (typeof INTEREST_FIELDS)[number]
export type Interests = Record<InterestField, string[]>

export const NO_INTERESTS: Interests = { medium: [], genre: [], mood: [] }

const KNOWN: Record<InterestField, ReadonlySet<string>> = {
  medium: new Set(MEDIA),
  genre: new Set(Object.values(GENRES).flat()),
  mood: new Set(MOODS),
}

export const KNOWN_INTERESTS: Record<InterestField, ReadonlySet<string>> = KNOWN

export function knownInterests(interests: Interests): Interests {
  const known = (field: InterestField) => [
    ...new Set(interests[field].filter((word) => KNOWN[field].has(word))),
  ]
  return {
    medium: known('medium'),
    genre: known('genre'),
    mood: known('mood'),
  }
}

export function joinInterests(first: Interests, second: Interests): Interests {
  return knownInterests({
    medium: [...first.medium, ...second.medium],
    genre: [...first.genre, ...second.genre],
    mood: [...first.mood, ...second.mood],
  })
}

const GENRE_NOUNS: Record<string, string> = {
  portrait: 'portraits',
  abstract: 'abstract work',
  figure: 'figure studies',
  ink: 'ink drawings',
  night: 'night scenes',
  coast: 'coast scenes',
  street: 'street scenes',
  landscape: 'landscapes',
  comic: 'comics',
  charcoal: 'charcoal drawings',
  documentary: 'documentary work',
}

export const nounFor = (genre: string) => GENRE_NOUNS[genre] ?? genre
