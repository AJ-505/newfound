import { NO_INTERESTS } from '#/catalogue/vocabulary'
import type { Interests } from '#/catalogue/vocabulary'

export const RESPONSE_TYPES = [
  'open',
  'play',
  'finish',
  'repeat',
  'skip',
] as const
export type ResponseType = (typeof RESPONSE_TYPES)[number]
export type TasteEventType = ResponseType | 'like'

export interface TasteEvent {
  type: TasteEventType
  creatorId: string
  workId: string
  at: number
}

const TASTE_TYPES: ReadonlySet<string> = new Set([...RESPONSE_TYPES, 'like'])

export const isTasteEvent = (
  event: Omit<TasteEvent, 'type'> & { type: string },
): event is TasteEvent => TASTE_TYPES.has(event.type)

export interface Taste {
  events: TasteEvent[]
  interests: Interests
}

export const EMPTY_TASTE: Taste = { events: [], interests: NO_INTERESTS }

const STRENGTH: Record<TasteEventType, number> = {
  skip: -1,
  open: 0,
  play: 1,
  finish: 2,
  repeat: 3,
  like: 4,
}

export const strongestOf = (events: readonly [TasteEvent, ...TasteEvent[]]) =>
  events.reduce((top, event) =>
    STRENGTH[event.type] >= STRENGTH[top.type] ? event : top,
  )

export const isLiked = (taste: Taste, workId: string) =>
  taste.events.some((event) => event.type === 'like' && event.workId === workId)

export const withoutLike = (taste: Taste, workId: string): Taste => ({
  ...taste,
  events: taste.events.filter(
    (event) => event.type !== 'like' || event.workId !== workId,
  ),
})
