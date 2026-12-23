export type SignalType =
  | 'skip'
  | 'shown'
  | 'open'
  | 'play'
  | 'finish'
  | 'repeat'
  | 'like'
  | 'gift'

export type TasteField = 'mood' | 'genre' | 'medium' | 'place' | 'language'
export type Lane = 'match' | 'new' | 'first' | 'earned' | 'again'

export interface Rankable {
  id: string
  name: string
  medium: string
  genre: string
  mood: string
  place: string
  language?: string
  shown?: number
  finished?: number
  returned?: number
}

export interface RankEvent {
  creatorId: string
  type: SignalType
  at: number
}

export interface RankResponse {
  accountId: string
  creatorId: string
  at: number
  finished: boolean
  returned: boolean
}

export interface RankedCreator<C> {
  creator: C
  lane: Lane
  score: number
  reason: { because: string | null; shared: TasteField[]; text: string }
}

export function rank<C extends Rankable>(
  creators: readonly C[],
  history: {
    events?: readonly RankEvent[]
    interests?: Partial<Record<TasteField, readonly string[]>>
  },
  options?: {
    limit?: number
    medium?: string | null
    seed?: string
    now?: number
    responses?: readonly RankResponse[]
  },
): RankedCreator<C>[]
