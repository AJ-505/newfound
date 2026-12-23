import { nounFor } from '#/catalogue/vocabulary'
import type { Catalogue, Creator } from '#/catalogue/catalogue'
import type { TasteField } from '../../ranking/rank.mjs'
import type { Pick } from './recommend'
import { strongestOf } from './taste'
import type { Taste, TasteEventType } from './taste'

const REASONS: Record<TasteEventType, string> = {
  skip: 'whose work you skipped',
  open: 'whose page you opened',
  play: 'whose work you played',
  finish: 'whose work you finished',
  repeat: 'whose work you played again',
  like: 'whose work you liked',
}

export const DID: Record<TasteEventType, string> = {
  skip: 'skipped',
  open: 'looked at',
  play: 'played',
  finish: 'finished',
  repeat: 'keep playing',
  like: 'liked',
}

export const capital = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1)

export const listed = (words: readonly string[]) =>
  words.length < 2
    ? words.join('')
    : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`

export const kindLine = (creator: Creator) =>
  `${capital(creator.medium)}, ${creator.place}`

export const countPeople = (count: number) =>
  `${count} ${count === 1 ? 'person' : 'people'}`

function sharedPhrase(creator: Creator, shared: readonly TasteField[]) {
  const has = (field: TasteField) => shared.includes(field)
  const noun = has('genre')
    ? nounFor(creator.genre)
    : has('medium')
      ? creator.medium
      : 'work'
  const words = has('mood') ? `${creator.mood} ${noun}` : noun
  if (has('mood') && noun !== 'work') return words
  if (has('place')) return `${words} from ${creator.place}`
  if (has('language')) return `${words} in ${creator.language}`
  return words
}

function laneText({ creator, lane }: Pick, taste: Taste, catalogue: Catalogue) {
  if (lane === 'again') return 'You have seen this creator before.'
  if (lane === 'earned')
    return `Rising: ${creator.finished} of the first ${creator.shown} people stayed to the end.`
  if (lane === 'first')
    return creator.shown === 0
      ? 'New here: nobody has seen this creator yet.'
      : `New here: ${countPeople(creator.shown)} ${creator.shown === 1 ? 'has' : 'have'} seen this creator so far.`
  if (lane === 'new') {
    const knowsMedium = taste.events.some(
      ({ creatorId }) =>
        catalogue.creatorById.get(creatorId)?.medium === creator.medium,
    )
    return `New for you: ${knowsMedium ? nounFor(creator.genre) : creator.medium}.`
  }
  return ''
}

function matchText(
  { creator, lane, reason }: Pick,
  taste: Taste,
  catalogue: Catalogue,
) {
  const source = reason.because && catalogue.creatorById.get(reason.because)
  const [first, ...rest] = taste.events.filter(
    ({ creatorId }) => creatorId === reason.because,
  )
  if (source && first) {
    const { type } = strongestOf([first, ...rest])
    return `${capital(sharedPhrase(creator, reason.shared))}, like ${source.name}, ${REASONS[type]}.`
  }
  if (reason.shared.length > 0)
    return `You chose ${sharedPhrase(creator, reason.shared)}.`
  if (lane !== 'match' && lane !== 'new') return ''
  return creator.shown === 0
    ? 'Nobody has seen this creator yet.'
    : `${creator.finished} of ${countPeople(creator.shown)} stayed to the end.`
}

export const reasonText = (pick: Pick, taste: Taste, catalogue: Catalogue) =>
  [laneText(pick, taste, catalogue), matchText(pick, taste, catalogue)]
    .filter(Boolean)
    .join(' ')
