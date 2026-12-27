export interface KeyValueStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export const RECENT_SEARCHES_KEY = 'newfound:search:recent'
export const RECENT_PICKS_KEY = 'newfound:search:picks'
export const RECENT_SEARCH_LIMIT = 6
export const RECENT_PICK_LIMIT = 40

function browserStore(): KeyValueStore | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function cleanQuery(query: string): string {
  return query.replace(/\s+/g, ' ').trim()
}

export function parseRecentSearches(raw: string | null): string[] {
  if (!raw) return []
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return []
  }
  if (!Array.isArray(parsed)) return []
  const seen = new Set<string>()
  const searches: string[] = []
  for (const item of parsed) {
    if (typeof item !== 'string') continue
    const clean = cleanQuery(item)
    if (!clean) continue
    const key = clean.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    searches.push(clean)
    if (searches.length >= RECENT_SEARCH_LIMIT) break
  }
  return searches
}

export function parseRecentPicks(raw: string | null): string[] {
  if (!raw) return []
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return []
  }
  if (!Array.isArray(parsed)) return []
  const seen = new Set<string>()
  const picks: string[] = []
  for (const item of parsed) {
    if (typeof item !== 'string' || !item || seen.has(item)) continue
    seen.add(item)
    picks.push(item)
    if (picks.length >= RECENT_PICK_LIMIT) break
  }
  return picks
}

export function addRecentSearch(
  current: readonly string[],
  query: string,
): string[] {
  const clean = cleanQuery(query)
  if (!clean) return [...current]
  const key = clean.toLowerCase()
  const next = [clean]
  for (const item of current) {
    if (item.toLowerCase() === key) continue
    next.push(item)
    if (next.length >= RECENT_SEARCH_LIMIT) break
  }
  return next
}

export function addRecentPick(
  current: readonly string[],
  id: string,
): string[] {
  if (!id) return [...current]
  const next = [id]
  for (const item of current) {
    if (item === id) continue
    next.push(item)
    if (next.length >= RECENT_PICK_LIMIT) break
  }
  return next
}

function readText(key: string, store: KeyValueStore | null): string | null {
  if (!store) return null
  try {
    return store.getItem(key)
  } catch {
    return null
  }
}

function writeText(
  key: string,
  value: string,
  store: KeyValueStore | null,
): void {
  if (!store) return
  try {
    store.setItem(key, value)
  } catch {
    return
  }
}

function removeText(key: string, store: KeyValueStore | null): void {
  if (!store) return
  try {
    store.removeItem(key)
  } catch {
    return
  }
}

export function loadRecentSearches(store = browserStore()): string[] {
  return parseRecentSearches(readText(RECENT_SEARCHES_KEY, store))
}

export function rememberSearch(
  query: string,
  store = browserStore(),
): string[] {
  const next = addRecentSearch(loadRecentSearches(store), query)
  writeText(RECENT_SEARCHES_KEY, JSON.stringify(next), store)
  return next
}

export function clearRecentSearches(store = browserStore()): void {
  removeText(RECENT_SEARCHES_KEY, store)
}

export function loadRecentPicks(store = browserStore()): string[] {
  return parseRecentPicks(readText(RECENT_PICKS_KEY, store))
}

export function rememberPick(id: string, store = browserStore()): string[] {
  const next = addRecentPick(loadRecentPicks(store), id)
  writeText(RECENT_PICKS_KEY, JSON.stringify(next), store)
  return next
}
