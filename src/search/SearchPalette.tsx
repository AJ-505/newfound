import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type {
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  ReactNode,
} from 'react'
import { isSong } from '#/catalogue/catalogue'
import type {
  Catalogue,
  Creator,
  PlacedWork,
  Song,
} from '#/catalogue/catalogue'
import {
  clearRecentSearches,
  loadRecentPicks,
  loadRecentSearches,
  rememberPick,
  rememberSearch,
} from './history'
import { ARTFORM_LABELS, titleCase } from './knowledge'
import {
  buildPaletteSections,
  flattenSections,
  hotkeyIntent,
  isEditableTarget,
  nextIndex,
  resultOptionId,
} from './palette'
import type { ListedRow, PaletteRow } from './palette'
import {
  artformFacets,
  isFacetResult,
  membersOfFacet,
  searchCatalogue,
} from './rank'
import type { FacetResult, HighlightRange, SearchResult } from './rank'
import './search.css'

export interface SearchPaletteProps {
  open: boolean
  onClose: () => void
  catalogue: Catalogue
  onOpenCreator: (creator: Creator) => void
  onOpenWork: (work: PlacedWork) => void
  onPlayWork?: (work: Song) => void
  onBrowseFacet?: (facet: FacetResult) => void
  listed?: readonly ListedRow[]
  onOpenListed?: (id: string) => void
  onQueryChange?: (query: string) => void
}

const FACET_MEMBER_LIMIT = 30
const SEARCH_RESULT_LIMIT = 40

function PaletteIcon({ name }: { name: string }) {
  return (
    <svg className="icon" aria-hidden="true">
      <use href={`#i-${name}`} />
    </svg>
  )
}

function Thumb({ work }: { work: PlacedWork | undefined }) {
  if (work && work.image) {
    return (
      <img
        className="nf-thumb-img"
        src={work.image}
        alt=""
        loading="lazy"
        decoding="async"
      />
    )
  }
  return (
    <span
      className="nf-thumb-fallback"
      style={work ? { background: work.tone } : undefined}
      aria-hidden="true"
    />
  )
}

function FacetGlyph({ label }: { label: string }) {
  return (
    <span className="nf-thumb-glyph" aria-hidden="true">
      {label.charAt(0).toUpperCase()}
    </span>
  )
}

function Highlighted({
  text,
  ranges,
}: {
  text: string
  ranges: readonly HighlightRange[]
}) {
  if (ranges.length === 0) return <>{text}</>
  const parts: ReactNode[] = []
  let cursor = 0
  ranges.forEach((range, index) => {
    const start = Math.max(0, Math.min(text.length, range.start))
    const end = Math.max(start, Math.min(text.length, range.end))
    if (start > cursor) parts.push(text.slice(cursor, start))
    if (end > start) {
      parts.push(<mark key={index}>{text.slice(start, end)}</mark>)
    }
    cursor = end
  })
  if (cursor < text.length) parts.push(text.slice(cursor))
  return <>{parts}</>
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`
}

function workKindLabel(work: PlacedWork): string {
  const kind =
    work.kind ??
    (work.audio !== undefined
      ? 'song'
      : work.video !== undefined
        ? 'film'
        : 'picture')
  if (kind === 'song') return 'Song'
  if (kind === 'film') return 'Film'
  return 'Picture'
}

function resultTitle(result: SearchResult): string {
  if (result.kind === 'creator') return result.creator.name
  if (result.kind === 'work') return result.work.title
  if (result.kind === 'genre') return titleCase(result.genre)
  return result.label
}

function resultSubtitle(result: SearchResult): string {
  switch (result.kind) {
    case 'creator': {
      const parts = [
        ARTFORM_LABELS[result.creator.medium] ??
          titleCase(result.creator.medium),
        result.creator.place,
      ]
      if (result.creator.sample) parts.push('Sample')
      return parts.filter((part) => part.length > 0).join(' · ')
    }
    case 'work': {
      const parts = [result.creator.name, workKindLabel(result.work)]
      if (result.creator.sample) parts.push('Sample')
      return parts.join(' · ')
    }
    case 'artform':
      return `${plural(result.creators.length, 'creator', 'creators')} · ${plural(
        result.works.length,
        'work',
        'works',
      )}`
    case 'genre':
      return `Style · ${plural(
        result.creators.length,
        'creator',
        'creators',
      )} · ${plural(result.works.length, 'work', 'works')}`
    case 'city':
      return `${result.country ? `${result.country} · ` : ''}${plural(
        result.creators.length,
        'creator',
        'creators',
      )}`
    case 'country':
      return `Country · ${plural(
        result.creators.length,
        'creator',
        'creators',
      )}`
  }
}

function ResultRow({
  result,
  index,
  active,
  onHover,
  onChoose,
  onPlay,
}: {
  result: SearchResult
  index: number
  active: boolean
  onHover: () => void
  onChoose: () => void
  onPlay?: (work: PlacedWork) => void
}) {
  const playable = result.kind === 'work' && isSong(result.work)
  return (
    <div
      id={resultOptionId(index)}
      role="option"
      aria-selected={active}
      data-row-index={index}
      className={`nf-row${active ? ' is-active' : ''}`}
      onMouseMove={onHover}
      onClick={onChoose}
    >
      <span className="nf-thumb">
        {result.kind === 'creator' ? (
          <Thumb work={result.creator.works[0]} />
        ) : result.kind === 'work' ? (
          <Thumb work={result.work} />
        ) : (
          <FacetGlyph label={resultTitle(result)} />
        )}
      </span>
      <span className="nf-row-words">
        <span className="nf-row-title">
          <Highlighted text={resultTitle(result)} ranges={result.ranges} />
        </span>
        <span className="nf-row-sub">{resultSubtitle(result)}</span>
      </span>
      {playable && onPlay && result.kind === 'work' ? (
        <button
          className="nf-row-play"
          type="button"
          aria-label={`Play ${result.work.title}`}
          onClick={(event) => {
            event.stopPropagation()
            onPlay(result.work)
          }}
        >
          <PaletteIcon name="play-fill" />
        </button>
      ) : result.kind !== 'work' ? (
        <span className="nf-row-go" aria-hidden="true">
          <PaletteIcon name="arrow-right" />
        </span>
      ) : null}
    </div>
  )
}

function RecentRow({
  query,
  index,
  active,
  onHover,
  onChoose,
}: {
  query: string
  index: number
  active: boolean
  onHover: () => void
  onChoose: () => void
}) {
  return (
    <div
      id={resultOptionId(index)}
      role="option"
      aria-selected={active}
      data-row-index={index}
      className={`nf-row${active ? ' is-active' : ''}`}
      onMouseMove={onHover}
      onClick={onChoose}
    >
      <span className="nf-thumb nf-thumb-icon">
        <PaletteIcon name="magnifying-glass" />
      </span>
      <span className="nf-row-words">
        <span className="nf-row-title">{query}</span>
        <span className="nf-row-sub">Recent search</span>
      </span>
      <span className="nf-row-go" aria-hidden="true">
        <PaletteIcon name="arrow-right" />
      </span>
    </div>
  )
}

function BrowseRow({
  facet,
  index,
  active,
  onHover,
  onChoose,
}: {
  facet: FacetResult
  index: number
  active: boolean
  onHover: () => void
  onChoose: () => void
}) {
  return (
    <div
      id={resultOptionId(index)}
      role="option"
      aria-selected={active}
      data-row-index={index}
      className={`nf-row${active ? ' is-active' : ''}`}
      onMouseMove={onHover}
      onClick={onChoose}
    >
      <span className="nf-thumb">
        <FacetGlyph label={facet.label} />
      </span>
      <span className="nf-row-words">
        <span className="nf-row-title">{facet.label}</span>
        <span className="nf-row-sub">{resultSubtitle(facet)}</span>
      </span>
      <span className="nf-row-go" aria-hidden="true">
        <PaletteIcon name="arrow-right" />
      </span>
    </div>
  )
}

export function useSearchHotkeys(
  onOpen: () => void,
  onClose?: () => void,
  isOpen = false,
): void {
  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      const intent = hotkeyIntent(event, isEditableTarget(event.target))
      if (intent === null) return
      if (intent === 'toggle' && isOpen && onClose) {
        event.preventDefault()
        onClose()
        return
      }
      event.preventDefault()
      onOpen()
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [isOpen, onClose, onOpen])
}

export function SearchField({
  onOpen,
  className,
}: {
  onOpen: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      className={`nf-search-field${className ? ` ${className}` : ''}`}
      onClick={onOpen}
      aria-label="Search Newfound"
      aria-haspopup="dialog"
    >
      <PaletteIcon name="magnifying-glass" />
      <span className="nf-search-placeholder nf-search-long">
        Search name, city or style
      </span>
      <span className="nf-search-placeholder nf-search-short">Search</span>
      <kbd className="nf-search-hint">/</kbd>
    </button>
  )
}

export function SearchPalette({
  open,
  onClose,
  catalogue,
  onOpenCreator,
  onOpenWork,
  onPlayWork,
  onBrowseFacet,
  listed,
  onOpenListed,
  onQueryChange,
}: SearchPaletteProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const listRef = useRef<HTMLDivElement | null>(null)
  const listId = useId()
  const [query, setQuery] = useState('')
  const [facet, setFacet] = useState<FacetResult | null>(null)
  const [recentSearches, setRecentSearches] = useState<string[]>([])
  const [picks, setPicks] = useState<string[]>([])
  const [active, setActive] = useState(0)

  const artforms = useMemo(() => artformFacets(catalogue), [catalogue])
  const trimmed = query.trim()
  const rawResults = useMemo(
    () =>
      trimmed.length > 0
        ? searchCatalogue(catalogue, query, {
            limit: SEARCH_RESULT_LIMIT,
            recent: picks,
          })
        : [],
    [catalogue, picks, query, trimmed],
  )
  const facetCreators = useMemo(
    () => (facet ? new Set(facet.creators.map((creator) => creator.id)) : null),
    [facet],
  )
  const facetWorks = useMemo(
    () => (facet ? new Set(facet.works.map((work) => work.id)) : null),
    [facet],
  )
  const results = useMemo(() => {
    if (!facet || !facetCreators || !facetWorks) return rawResults
    if (trimmed.length === 0) return []
    return rawResults.filter((result) => {
      if (result.kind === 'creator') {
        return facetCreators.has(result.creator.id)
      }
      if (result.kind === 'work') return facetWorks.has(result.work.id)
      return false
    })
  }, [facet, facetCreators, facetWorks, rawResults, trimmed])
  const members = useMemo(
    () =>
      facet && trimmed.length === 0
        ? membersOfFacet(facet).slice(0, FACET_MEMBER_LIMIT)
        : [],
    [facet, trimmed],
  )
  const sections = useMemo(
    () =>
      buildPaletteSections({
        query,
        facet,
        results,
        members,
        recentSearches,
        artforms,
        listed,
      }),
    [artforms, facet, listed, members, query, recentSearches, results],
  )
  const rows = useMemo(() => flattenSections(sections), [sections])
  const safeActive =
    rows.length === 0 ? -1 : Math.min(Math.max(active, 0), rows.length - 1)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (!open) {
      if (dialog.open) dialog.close()
      return
    }
    if (!dialog.open) dialog.showModal()
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled) return
      setQuery('')
      setFacet(null)
      setPicks(loadRecentPicks())
      setRecentSearches(loadRecentSearches())
      setActive(0)
      inputRef.current?.focus()
    })
    return () => {
      cancelled = true
    }
  }, [open])

  useEffect(() => {
    if (!open || safeActive < 0) return
    const list = listRef.current
    if (!list) return
    const row = list.querySelector<HTMLElement>(
      `[data-row-index="${safeActive}"]`,
    )
    row?.scrollIntoView({ block: 'nearest' })
  }, [open, safeActive])

  const recordQuery = () => {
    if (trimmed.length > 0) setRecentSearches(rememberSearch(query))
  }

  const recordPick = (id: string) => {
    setPicks(rememberPick(id))
  }

  const chooseResult = (result: SearchResult) => {
    recordQuery()
    recordPick(result.id)
    if (isFacetResult(result)) {
      if (onBrowseFacet) {
        onBrowseFacet(result)
        onClose()
        return
      }
      setFacet(result)
      setQuery('')
      setActive(0)
      inputRef.current?.focus()
      return
    }
    if (result.kind === 'creator') {
      onOpenCreator(result.creator)
      onClose()
      return
    }
    if (result.kind === 'work') {
      onOpenWork(result.work)
      onClose()
    }
  }

  const chooseRow = (row: PaletteRow) => {
    if (row.kind === 'recent') {
      setQuery(row.query)
      setActive(0)
      inputRef.current?.focus()
      return
    }
    if (row.kind === 'facet') {
      chooseResult(row.facet)
      return
    }
    if (row.kind === 'listed') {
      recordQuery()
      onOpenListed?.(row.hit.id)
      onClose()
      return
    }
    chooseResult(row.result)
  }

  const playWork = (work: PlacedWork) => {
    if (!onPlayWork || !isSong(work)) return
    recordQuery()
    recordPick(`work:${work.id}`)
    onPlayWork(work)
    onClose()
  }

  const moveActive = (delta: number) => {
    if (rows.length === 0) return
    setActive(nextIndex(safeActive, delta, rows.length))
  }

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDialogElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      moveActive(1)
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      moveActive(-1)
      return
    }
    if (event.key === 'Enter') {
      if (event.nativeEvent.isComposing) return
      const row = rows[safeActive]
      if (row) {
        event.preventDefault()
        chooseRow(row)
      }
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
      return
    }
    if (
      event.key === 'Backspace' &&
      query === '' &&
      facet !== null &&
      !event.metaKey &&
      !event.ctrlKey
    ) {
      event.preventDefault()
      setFacet(null)
      setActive(0)
      inputRef.current?.focus()
    }
  }

  const handleDialogClick = (event: ReactMouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) onClose()
  }

  const clearQuery = () => {
    setQuery('')
    setActive(0)
    inputRef.current?.focus()
  }

  const clearFacet = () => {
    setFacet(null)
    setActive(0)
    inputRef.current?.focus()
  }

  const forgetRecents = () => {
    clearRecentSearches()
    setRecentSearches([])
    inputRef.current?.focus()
  }

  let rowCursor = -1
  const body =
    sections.length > 0 ? (
      sections.map((section) => (
        <div
          className="nf-section"
          role="group"
          aria-label={section.label}
          key={section.key}
        >
          <div className="nf-section-head">
            <span className="nf-section-label">{section.label}</span>
            {section.key === 'recent' ? (
              <button
                className="nf-section-clear"
                type="button"
                onClick={(event) => {
                  event.stopPropagation()
                  forgetRecents()
                }}
              >
                Clear
              </button>
            ) : null}
          </div>
          {section.rows.map((row) => {
            rowCursor += 1
            const rowIndex = rowCursor
            const isActive = rowIndex === safeActive
            const onHover = () => {
              if (!isActive) setActive(rowIndex)
            }
            if (row.kind === 'recent') {
              return (
                <RecentRow
                  key={row.id}
                  query={row.query}
                  index={rowIndex}
                  active={isActive}
                  onHover={onHover}
                  onChoose={() => chooseRow(row)}
                />
              )
            }
            if (row.kind === 'facet') {
              return (
                <BrowseRow
                  key={row.id}
                  facet={row.facet}
                  index={rowIndex}
                  active={isActive}
                  onHover={onHover}
                  onChoose={() => chooseRow(row)}
                />
              )
            }
            if (row.kind === 'listed') {
              return (
                <div
                  key={row.id}
                  id={resultOptionId(rowIndex)}
                  role="option"
                  aria-selected={isActive}
                  data-row-index={rowIndex}
                  className={`nf-row${isActive ? ' is-active' : ''}`}
                  onMouseMove={onHover}
                  onClick={() => chooseRow(row)}
                >
                  <span className="nf-thumb">
                    <span className="nf-thumb-fallback">
                      {row.hit.name.slice(0, 1).toUpperCase()}
                    </span>
                  </span>
                  <span className="nf-row-words">
                    <span className="nf-row-title">{row.hit.name}</span>
                    <span className="nf-row-sub">
                      Not on Newfound yet ·{' '}
                      {[row.hit.artForm, row.hit.city || row.hit.country]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  <span className="nf-row-go" aria-hidden="true">
                    <PaletteIcon name="arrow-right" />
                  </span>
                </div>
              )
            }
            return (
              <ResultRow
                key={row.id}
                result={row.result}
                index={rowIndex}
                active={isActive}
                onHover={onHover}
                onChoose={() => chooseRow(row)}
                onPlay={onPlayWork ? playWork : undefined}
              />
            )
          })}
        </div>
      ))
    ) : (
      <div className="nf-empty" role="status">
        <p className="nf-empty-title">
          {facet ? `No matches in ${facet.label}` : `Nothing for "${trimmed}"`}
        </p>
        <p className="nf-empty-note">
          {facet
            ? 'Try another word or clear the filter.'
            : 'Try a name, a city such as Lagos, or a style such as highlife.'}
        </p>
      </div>
    )

  return (
    <dialog
      ref={dialogRef}
      className="nf-palette glass"
      aria-label="Search Newfound"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClose={() => {
        if (open) onClose()
      }}
      onClick={handleDialogClick}
      onKeyDown={handleKeyDown}
    >
      <div className="nf-palette-head">
        <span className="nf-palette-icon" aria-hidden="true">
          <PaletteIcon name="magnifying-glass" />
        </span>
        {facet ? (
          <button
            type="button"
            className="nf-chip"
            onClick={clearFacet}
            aria-label={`Clear ${facet.label} filter`}
          >
            <span>{facet.label}</span>
            <PaletteIcon name="x" />
          </button>
        ) : null}
        <input
          ref={inputRef}
          className="nf-palette-input"
          type="text"
          inputMode="search"
          enterKeyHint="search"
          role="combobox"
          aria-expanded
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            safeActive >= 0 ? resultOptionId(safeActive) : undefined
          }
          aria-label="Search Newfound"
          placeholder={
            facet
              ? `Search in ${facet.label}`
              : 'Search creators, works, cities, styles'
          }
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setActive(0)
            onQueryChange?.(event.target.value)
          }}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
        />
        {query.length > 0 ? (
          <button
            type="button"
            className="nf-palette-clear"
            onClick={clearQuery}
            aria-label="Clear search"
          >
            <PaletteIcon name="x" />
          </button>
        ) : (
          <kbd className="nf-palette-esc">esc</kbd>
        )}
      </div>
      <div
        ref={listRef}
        className="nf-palette-list"
        id={listId}
        role="listbox"
        aria-label="Search results"
      >
        {body}
      </div>
      <div className="nf-palette-foot" aria-hidden="true">
        <span className="nf-foot-key">
          <kbd>↑</kbd>
          <kbd>↓</kbd> Move
        </span>
        <span className="nf-foot-key">
          <kbd>↵</kbd> Open
        </span>
        <span className="nf-foot-key nf-foot-wide">
          <kbd>esc</kbd> Close
        </span>
        <span className="nf-foot-brand">
          <i className="nf-foot-dot" />
          Newfound search
        </span>
      </div>
    </dialog>
  )
}
