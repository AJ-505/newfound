import { describe, expect, test } from 'vitest'
import { freshState } from './rules'
import { loadState, saveState, storageKey } from './store'

function memoryStorage(): Storage {
  const data = new Map<string, string>()
  return {
    get length() {
      return data.size
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => {
      data.delete(key)
    },
    setItem: (key, value) => {
      data.set(key, value)
    },
  }
}

const NOW = Date.UTC(2027, 0, 5, 12, 0, 0)

describe('gift store', () => {
  test('uses a per-user key', () => {
    expect(storageKey('u1')).toBe('newfound.gifts.v1:u1')
  })

  test('missing, corrupt and wrong-version data return fresh state', () => {
    const storage = memoryStorage()
    expect(loadState(storage, 'u1', NOW)).toEqual(freshState(NOW))
    storage.setItem(storageKey('u1'), '{bad json')
    expect(loadState(storage, 'u1', NOW)).toEqual(freshState(NOW))
    storage.setItem(storageKey('u1'), JSON.stringify({ version: 2 }))
    expect(loadState(storage, 'u1', NOW)).toEqual(freshState(NOW))
  })

  test('no storage or a throwing storage fails closed', () => {
    expect(loadState(null, 'u1', NOW)).toBeNull()
    expect(saveState(null, 'u1', freshState(NOW))).toBe(false)
    const broken: Storage = {
      ...memoryStorage(),
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    }
    expect(loadState(broken, 'u1', NOW)).toBeNull()
    expect(saveState(broken, 'u1', freshState(NOW))).toBe(false)
  })

  test('saves and loads the full state', () => {
    const storage = memoryStorage()
    const state = {
      ...freshState(NOW),
      R: 22,
      optedOut: true,
      knownGifts: ['ada:1'],
    }
    expect(saveState(storage, 'u1', state)).toBe(true)
    expect(loadState(storage, 'u1', NOW)).toEqual(state)
  })
})
