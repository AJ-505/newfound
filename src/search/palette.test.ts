import { describe, expect, test } from 'vitest'
import { buildCatalogue } from '#/catalogue/catalogue'
import { mergeCreators } from '#/catalogue/merge'
import {
  artformFacets,
  createSearchIndex,
  isFacetResult,
  membersOfFacet,
  search,
} from './rank'
import type { FacetResult, SearchResult } from './rank'
import {
  buildPaletteSections,
  flattenSections,
  hotkeyIntent,
  isEditableTarget,
  nextIndex,
  resultOptionId,
} from './palette'

const catalogue = buildCatalogue(mergeCreators(null))

describe('hotkeys', () => {
  const base = {
    key: 'k',
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
  }

  test('Ctrl K toggles the palette', () => {
    expect(hotkeyIntent({ ...base, ctrlKey: true }, false)).toBe('toggle')
  })

  test('Cmd K toggles the palette', () => {
    expect(hotkeyIntent({ ...base, metaKey: true }, false)).toBe('toggle')
  })

  test('Ctrl Alt K is ignored', () => {
    expect(
      hotkeyIntent({ ...base, ctrlKey: true, altKey: true }, false),
    ).toBeNull()
  })

  test('slash opens the palette outside fields', () => {
    expect(hotkeyIntent({ ...base, key: '/' }, false)).toBe('open')
  })

  test('slash does not open the palette inside a field', () => {
    expect(hotkeyIntent({ ...base, key: '/' }, true)).toBeNull()
  })

  test('Ctrl slash is ignored', () => {
    expect(hotkeyIntent({ ...base, key: '/', ctrlKey: true }, false)).toBeNull()
  })

  test('a plain letter is ignored', () => {
    expect(hotkeyIntent({ ...base, key: 'd' }, false)).toBeNull()
  })

  test('input like targets are editable', () => {
    expect(isEditableTarget({ tagName: 'INPUT' })).toBe(true)
    expect(isEditableTarget({ tagName: 'textarea' })).toBe(true)
    expect(isEditableTarget({ tagName: 'SELECT' })).toBe(true)
    expect(isEditableTarget({ tagName: 'DIV', isContentEditable: true })).toBe(
      true,
    )
  })

  test('ordinary elements are not editable', () => {
    expect(isEditableTarget({ tagName: 'BUTTON' })).toBe(false)
    expect(isEditableTarget(null)).toBe(false)
    expect(isEditableTarget({})).toBe(false)
  })
})

describe('active index movement', () => {
  test('moves down and wraps', () => {
    expect(nextIndex(0, 1, 3)).toBe(1)
    expect(nextIndex(2, 1, 3)).toBe(0)
  })

  test('moves up and wraps', () => {
    expect(nextIndex(2, -1, 3)).toBe(1)
    expect(nextIndex(0, -1, 3)).toBe(2)
  })

  test('starts at the first or last row', () => {
    expect(nextIndex(-1, 1, 3)).toBe(0)
    expect(nextIndex(-1, -1, 3)).toBe(2)
  })

  test('an empty list has no active row', () => {
    expect(nextIndex(0, 1, 0)).toBe(-1)
  })

  test('option ids include the row index', () => {
    expect(resultOptionId(4)).toBe('nf-search-option-4')
  })
})

describe('palette sections', () => {
  const index = createSearchIndex(catalogue)
  const artforms = artformFacets(catalogue)

  test('an empty query shows recent searches then art forms', () => {
    const sections = buildPaletteSections({
      query: '',
      facet: null,
      results: [],
      members: [],
      recentSearches: ['dami', 'lagos'],
      artforms,
    })
    expect(sections.map((section) => section.key)).toEqual(['recent', 'browse'])
    expect(sections[0]?.rows.map((row) => row.kind)).toEqual([
      'recent',
      'recent',
    ])
    expect(sections[1]?.rows).toHaveLength(6)
    expect(sections[1]?.rows[0]?.kind).toBe('facet')
  })

  test('an empty query with no recents shows only art forms', () => {
    const sections = buildPaletteSections({
      query: '',
      facet: null,
      results: [],
      members: [],
      recentSearches: [],
      artforms,
    })
    expect(sections.map((section) => section.key)).toEqual(['browse'])
  })

  test('a query groups results into labelled sections', () => {
    const results = search(index, 'lagos')
    const sections = buildPaletteSections({
      query: 'lagos',
      facet: null,
      results,
      members: [],
      recentSearches: ['dami'],
      artforms,
    })
    expect(sections.map((section) => section.key)).toEqual([
      'places',
      'creators',
      'works',
    ])
    expect(sections[0]?.label).toBe('Places')
    expect(flattenSections(sections)).toHaveLength(results.length)
  })

  test('a facet view lists its members grouped', () => {
    const facet = search(index, 'ghana').find(isFacetResult)
    expect(facet).toBeDefined()
    if (!facet) return
    const sections = buildPaletteSections({
      query: '',
      facet,
      results: [],
      members: membersOfFacet(facet),
      recentSearches: [],
      artforms,
    })
    expect(sections.map((section) => section.key)).toEqual([
      'facet-creators',
      'facet-works',
    ])
    expect(flattenSections(sections)).toHaveLength(4)
  })

  test('a query inside a facet keeps only facet members', () => {
    const facet = search(index, 'lagos').find(isFacetResult)
    expect(facet).toBeDefined()
    if (!facet) return
    const creatorIds = new Set(facet.creators.map((creator) => creator.id))
    const results = search(index, 'dami').filter((result) =>
      result.kind === 'creator' ? creatorIds.has(result.creator.id) : false,
    )
    const sections = buildPaletteSections({
      query: 'dami',
      facet,
      results,
      members: [],
      recentSearches: [],
      artforms,
    })
    expect(sections).toHaveLength(1)
    expect(sections[0]?.key).toBe('creators')
  })

  test('no result gives no sections', () => {
    const sections = buildPaletteSections({
      query: 'zzzz',
      facet: null,
      results: [],
      members: [],
      recentSearches: [],
      artforms,
    })
    expect(sections).toEqual([])
  })

  test('facet type guard separates facets from creators and works', () => {
    const results = search(index, 'lagos')
    const facets = results.filter(isFacetResult)
    expect(facets.length).toBeGreaterThan(0)
    const plain = results.filter((result) => !isFacetResult(result))
    expect(
      plain.every(
        (result) => result.kind === 'creator' || result.kind === 'work',
      ),
    ).toBe(true)
  })

  test('facet rows stay usable as facet results', () => {
    const facet: FacetResult | undefined = search(index, 'music').find(
      isFacetResult,
    )
    expect(facet?.kind).toBe('artform')
  })

  test('member results are plain creators and works', () => {
    const facet = search(index, 'enugu').find(isFacetResult)
    if (!facet) throw new Error('expected a facet')
    const members: SearchResult[] = membersOfFacet(facet)
    expect(members.map((result) => result.kind)).toEqual([
      'creator',
      'work',
      'work',
    ])
  })
})
