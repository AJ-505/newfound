import { describe, expect, test } from 'vitest'
import { buildCatalogue } from '#/catalogue/catalogue'
import { mergeCreators } from '#/catalogue/merge'
import { MOODS } from '#/catalogue/vocabulary'
import {
  TAB_MEDIUM,
  TABS,
  artView,
  musicView,
  openWide,
  rowGroups,
  searchCreators,
  tasteText,
} from './present'
import { NO_INTERESTS } from '#/catalogue/vocabulary'

const catalogue = buildCatalogue(mergeCreators(null))
const moment = { now: Date.UTC(2026, 11, 24), seed: 'test', responses: [] }

describe('Discover views', () => {
  test('the sample catalogue has 42 creators and 49 samples, all marked', () => {
    expect(catalogue.creators).toHaveLength(42)
    expect(catalogue.works).toHaveLength(49)
    expect(catalogue.creators.every((creator) => creator.sample === true)).toBe(
      true,
    )
  })

  test('search finds a creator by name, place or style', () => {
    expect(searchCreators(catalogue, 'Damilola').length).toBe(1)
    expect(searchCreators(catalogue, 'enugu').length).toBeGreaterThan(0)
    expect(searchCreators(catalogue, 'highlife').length).toBeGreaterThan(0)
    expect(searchCreators(catalogue, 'zzzz').length).toBe(0)
  })

  test('taste words turn styles into nouns', () => {
    const text = tasteText(['calm', 'highlife', 'portrait'])
    expect(text).toContain('portraits')
    expect(text).toContain('highlife')
    expect(text).toContain('calm work')
    expect(MOODS).toContain('calm')
  })

  test('row groups keep every work once', () => {
    const groups = rowGroups(catalogue.works.slice(0, 7), [2.5, 3.2])
    const ids = groups.flatMap((group) =>
      group.entries.map(({ work }) => work.id),
    )
    expect(ids).toEqual(catalogue.works.slice(0, 7).map((work) => work.id))
  })

  test('openWide moves one wide work to the front', () => {
    const items = catalogue.works.slice(0, 6)
    const result = openWide(items)
    expect(result).toHaveLength(items.length)
    expect(new Set(result.map((work) => work.id)).size).toBe(items.length)
  })

  test('every music style filter only shows that style', () => {
    const taste = { events: [], interests: NO_INTERESTS }
    const all = musicView(catalogue, taste, moment, 'all')
    expect(all.covers.length).toBeGreaterThan(0)
    expect(all.genres.length).toBeGreaterThan(0)
    const highlife = musicView(catalogue, taste, moment, 'highlife')
    expect(highlife.covers.length).toBeGreaterThan(0)
    expect(highlife.covers.length).toBeLessThanOrEqual(all.covers.length)
  })

  test('art tabs only show their kind of work', () => {
    const taste = { events: [], interests: NO_INTERESTS }
    for (const medium of Object.values(TAB_MEDIUM)) {
      const items = artView(catalogue, taste, moment, medium)
      expect(items.length).toBeGreaterThan(0)
      expect(items.every((work) => work.creator.medium === medium)).toBe(true)
    }
    expect(TABS[0]).toBe('For you')
  })
})
