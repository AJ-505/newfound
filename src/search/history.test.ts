import { describe, expect, test } from 'vitest'
import {
  RECENT_PICKS_KEY,
  RECENT_SEARCHES_KEY,
  addRecentPick,
  addRecentSearch,
  clearRecentSearches,
  loadRecentPicks,
  loadRecentSearches,
  parseRecentPicks,
  parseRecentSearches,
  rememberPick,
  rememberSearch,
} from './history'
import type { KeyValueStore } from './history'

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value)
    },
    removeItem: (key) => {
      data.delete(key)
    },
  }
}

describe('recent searches', () => {
  test('a new search goes first', () => {
    expect(addRecentSearch(['lagos'], 'highlife')).toEqual([
      'highlife',
      'lagos',
    ])
  })

  test('a repeated search moves to the front', () => {
    expect(addRecentSearch(['lagos', 'onitsha'], 'LAGOS')).toEqual([
      'LAGOS',
      'onitsha',
    ])
  })

  test('spaces collapse and empty queries are ignored', () => {
    expect(addRecentSearch(['lagos'], '  slow   water  ')).toEqual([
      'slow water',
      'lagos',
    ])
    expect(addRecentSearch(['lagos'], '   ')).toEqual(['lagos'])
  })

  test('the list stops at six searches', () => {
    let list: string[] = []
    for (const query of ['a', 'b', 'c', 'd', 'e', 'f', 'g']) {
      list = addRecentSearch(list, query)
    }
    expect(list).toHaveLength(6)
    expect(list[0]).toBe('g')
    expect(list[5]).toBe('b')
  })

  test('corrupt stored JSON loads as empty', () => {
    expect(parseRecentSearches('{bad')).toEqual([])
    expect(parseRecentSearches(null)).toEqual([])
    expect(parseRecentSearches('42')).toEqual([])
  })

  test('bad stored items are dropped and duplicates are removed', () => {
    expect(
      parseRecentSearches(
        JSON.stringify([1, null, ' Lagos ', 'lagos', '', 'highlife']),
      ),
    ).toEqual(['Lagos', 'highlife'])
  })

  test('the stored list is capped on load', () => {
    const raw = JSON.stringify(['a', 'b', 'c', 'd', 'e', 'f', 'g'])
    expect(parseRecentSearches(raw)).toHaveLength(6)
  })

  test('rememberSearch stores to the key', () => {
    const store = memoryStore()
    const next = rememberSearch('dami', store)
    expect(next).toEqual(['dami'])
    expect(loadRecentSearches(store)).toEqual(['dami'])
    expect(store.data.get(RECENT_SEARCHES_KEY)).toBe('["dami"]')
  })

  test('rememberSearch keeps earlier searches', () => {
    const store = memoryStore()
    rememberSearch('dami', store)
    const next = rememberSearch('lagos', store)
    expect(next).toEqual(['lagos', 'dami'])
  })

  test('clearRecentSearches removes the key', () => {
    const store = memoryStore()
    rememberSearch('dami', store)
    clearRecentSearches(store)
    expect(store.data.has(RECENT_SEARCHES_KEY)).toBe(false)
    expect(loadRecentSearches(store)).toEqual([])
  })

  test('a store that throws is safe', () => {
    const broken: KeyValueStore = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
      removeItem: () => {
        throw new Error('blocked')
      },
    }
    expect(loadRecentSearches(broken)).toEqual([])
    expect(rememberSearch('dami', broken)).toEqual(['dami'])
    expect(() => clearRecentSearches(broken)).not.toThrow()
  })
})

describe('recent picks', () => {
  test('a pick goes first and dedupes', () => {
    expect(addRecentPick(['work:a'], 'creator:b')).toEqual([
      'creator:b',
      'work:a',
    ])
    expect(addRecentPick(['work:a', 'creator:b'], 'work:a')).toEqual([
      'work:a',
      'creator:b',
    ])
  })

  test('empty picks are ignored', () => {
    expect(addRecentPick(['work:a'], '')).toEqual(['work:a'])
  })

  test('picks stop at forty', () => {
    let picks: string[] = []
    for (let number = 0; number < 50; number += 1) {
      picks = addRecentPick(picks, `work:${number}`)
    }
    expect(picks).toHaveLength(40)
    expect(picks[0]).toBe('work:49')
  })

  test('corrupt picks load as empty', () => {
    expect(parseRecentPicks('nope')).toEqual([])
    expect(parseRecentPicks('[1, "", "work:a", "work:a"]')).toEqual(['work:a'])
  })

  test('rememberPick stores to the key', () => {
    const store = memoryStore()
    expect(rememberPick('creator:damilola', store)).toEqual([
      'creator:damilola',
    ])
    expect(loadRecentPicks(store)).toEqual(['creator:damilola'])
    expect(store.data.get(RECENT_PICKS_KEY)).toBe('["creator:damilola"]')
  })
})
