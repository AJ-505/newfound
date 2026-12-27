import { groupResults } from './rank'
import type { FacetResult, SearchResult } from './rank'

export interface ListedRow {
  id: string
  name: string
  artForm: string
  subGenre: string
  country: string
  city: string
  why: string
}

export type PaletteRow =
  | { kind: 'result'; id: string; result: SearchResult }
  | { kind: 'recent'; id: string; query: string }
  | { kind: 'facet'; id: string; facet: FacetResult }
  | { kind: 'listed'; id: string; hit: ListedRow }

export interface PaletteSection {
  key: string
  label: string
  rows: PaletteRow[]
}

export interface HotkeyLike {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  shiftKey: boolean
}

export type HotkeyIntent = 'toggle' | 'open' | null

export function isEditableTarget(target: unknown): boolean {
  if (!target || typeof target !== 'object') return false
  const element = target as {
    tagName?: unknown
    isContentEditable?: unknown
  }
  if (element.isContentEditable === true) return true
  if (typeof element.tagName !== 'string') return false
  const tag = element.tagName.toUpperCase()
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}

export function hotkeyIntent(
  event: HotkeyLike,
  editable: boolean,
): HotkeyIntent {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
  if ((event.ctrlKey || event.metaKey) && !event.altKey && key === 'k') {
    return 'toggle'
  }
  if (
    key === '/' &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    !editable
  ) {
    return 'open'
  }
  return null
}

export function nextIndex(
  current: number,
  delta: number,
  count: number,
): number {
  if (count <= 0) return -1
  if (current < 0) return delta > 0 ? 0 : count - 1
  const next = (current + delta) % count
  return next < 0 ? next + count : next
}

export function resultOptionId(index: number): string {
  return `nf-search-option-${index}`
}

export interface PaletteSectionsInput {
  query: string
  facet: FacetResult | null
  results: readonly SearchResult[]
  members: readonly SearchResult[]
  recentSearches: readonly string[]
  artforms: readonly FacetResult[]
  listed?: readonly ListedRow[]
}

export function buildPaletteSections(
  input: PaletteSectionsInput,
): PaletteSection[] {
  if (input.query.trim().length > 0) {
    const sections: PaletteSection[] = groupResults(input.results).map(
      (group) => ({
        key: group.key,
        label: group.label,
        rows: group.results.map((result) => ({
          kind: 'result' as const,
          id: result.id,
          result,
        })),
      }),
    )
    if (input.listed && input.listed.length > 0) {
      sections.push({
        key: 'listed',
        label: 'Found on the web',
        rows: input.listed.map((hit) => ({
          kind: 'listed' as const,
          id: `listed:${hit.id}`,
          hit,
        })),
      })
    }
    return sections
  }
  if (input.facet) {
    return groupResults(input.members).map((group) => ({
      key: `facet-${group.key}`,
      label: group.label,
      rows: group.results.map((result) => ({
        kind: 'result' as const,
        id: result.id,
        result,
      })),
    }))
  }
  const sections: PaletteSection[] = []
  if (input.recentSearches.length > 0) {
    sections.push({
      key: 'recent',
      label: 'Recent searches',
      rows: input.recentSearches.map((query, index) => ({
        kind: 'recent' as const,
        id: `recent:${index}:${query}`,
        query,
      })),
    })
  }
  if (input.artforms.length > 0) {
    sections.push({
      key: 'browse',
      label: 'Browse art forms',
      rows: input.artforms.map((facet) => ({
        kind: 'facet' as const,
        id: `browse:${facet.id}`,
        facet,
      })),
    })
  }
  return sections
}

export function flattenSections(
  sections: readonly PaletteSection[],
): PaletteRow[] {
  const rows: PaletteRow[] = []
  for (const section of sections) {
    for (const row of section.rows) rows.push(row)
  }
  return rows
}
