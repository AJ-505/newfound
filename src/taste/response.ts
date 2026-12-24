import type { PlacedWork } from '#/catalogue/catalogue'
import type { ResponseType, TasteEvent } from './taste'

export type Action = 'open' | 'play' | 'finish' | 'skip'

const DAY = 86_400_000
const dayOf = (at: number) => Math.floor(at / DAY)

export function responseFor(
  work: PlacedWork,
  action: Action,
  history: readonly TasteEvent[],
  now: number,
): ResponseType {
  const before = history.filter((event) => event.workId === work.id)
  const heardBefore = before.some((event) => event.type === 'finish')
  if (action === 'play') return heardBefore ? 'repeat' : 'play'
  const timed = work.audio !== undefined || work.video !== undefined
  const lookedOnAnotherDay = before.some(
    (event) => event.type === 'open' && dayOf(event.at) < dayOf(now),
  )
  if (action === 'open' && !timed && lookedOnAnotherDay) return 'repeat'
  return action
}
