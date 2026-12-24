import { describe, expect, test } from 'vitest'
import { buildCatalogue } from '#/catalogue/catalogue'
import { mergeCreators } from '#/catalogue/merge'
import { neighbour } from '#/player/queue'
import { responseFor } from './response'
import type { TasteEvent } from './taste'

const NOW = Date.UTC(2026, 11, 24, 12)
const YESTERDAY = NOW - 86_400_000
const catalogue = buildCatalogue(mergeCreators(null))
const song = catalogue.songs[0]!
const picture = catalogue.works.find((work) => !work.audio)!

const event = (
  type: TasteEvent['type'],
  workId: string,
  at: number,
): TasteEvent => ({ type, workId, at, creatorId: 'any' })

describe('what counts as coming back', () => {
  test('a song played again after a full listen is a return', () => {
    expect(responseFor(song, 'play', [], NOW)).toBe('play')
    const heard = [event('finish', song.id, YESTERDAY)]
    expect(responseFor(song, 'play', heard, NOW)).toBe('repeat')
  })

  test('a picture opened again on another day is a return', () => {
    const today = [event('open', picture.id, NOW - 1000)]
    const before = [event('open', picture.id, YESTERDAY)]
    expect(responseFor(picture, 'open', today, NOW)).toBe('open')
    expect(responseFor(picture, 'open', before, NOW)).toBe('repeat')
  })

  test('opening the page of a song is never a return', () => {
    const before = [event('open', song.id, YESTERDAY)]
    expect(responseFor(song, 'open', before, NOW)).toBe('open')
  })
})

describe('next and previous song', () => {
  const songs = catalogue.songs
  test('the list goes round at both ends', () => {
    expect(neighbour(songs, null, 1)).toBe(songs[0])
    expect(neighbour(songs, songs.at(-1)!, 1)).toBe(songs[0])
    expect(neighbour(songs, songs[0]!, -1)).toBe(songs.at(-1))
    expect(neighbour([], null, 1)).toBeUndefined()
  })
})
