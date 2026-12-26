import { describe, expect, test } from 'vitest'
import type { Song } from '#/catalogue/catalogue'
import { shouldBreak } from './adBreak'
import { after, neighbour } from './queue'

const song = (id: string) => ({ id }) as Song

describe('ad breaks', () => {
  test('free listeners get a break every third song and Premium gets none', () => {
    expect(
      [1, 2, 3, 4, 5, 6].map((starts) => shouldBreak(starts, false)),
    ).toEqual([false, false, true, false, false, true])
    expect(shouldBreak(3, false)).toBe(true)
    expect(shouldBreak(3, true)).toBe(false)
    expect(shouldBreak(6, true)).toBe(false)
  })

  test('the queue lists the songs after the current one and wraps', () => {
    const first = song('a')
    const second = song('b')
    const third = song('c')
    const songs = [first, second, third]
    expect(after(songs, second).map((item) => item.id)).toEqual(['c', 'a'])
    expect(after(songs, null).map((item) => item.id)).toEqual(['a', 'b', 'c'])
    expect(neighbour(songs, third, 1)?.id).toBe('a')
    expect(neighbour(songs, first, -1)?.id).toBe('c')
  })
})
