import { freshState } from './rules'
import type { GiftState } from './rules'

export function storageKey(userId: string) {
  return `newfound.gifts.v1:${userId}`
}

function validState(value: unknown): value is GiftState {
  if (typeof value !== 'object' || value === null) return false
  const data = value as Record<string, unknown>
  return (
    data.version === 1 &&
    typeof data.R === 'number' &&
    typeof data.rAt === 'number' &&
    typeof data.quietUntil === 'number' &&
    typeof data.creatorQuietUntil === 'object' &&
    data.creatorQuietUntil !== null &&
    Array.isArray(data.mutedCreators) &&
    Array.isArray(data.prompts) &&
    Array.isArray(data.knownGifts) &&
    typeof data.optedOut === 'boolean'
  )
}

export function loadState(
  storage: Storage | null,
  userId: string,
  now: number,
): GiftState | null {
  if (!storage) return null
  let raw: string | null
  try {
    raw = storage.getItem(storageKey(userId))
  } catch {
    return null
  }
  if (!raw) return freshState(now)
  try {
    const parsed: unknown = JSON.parse(raw)
    return validState(parsed) ? parsed : freshState(now)
  } catch {
    return freshState(now)
  }
}

export function saveState(
  storage: Storage | null,
  userId: string,
  state: GiftState,
): boolean {
  if (!storage) return false
  try {
    storage.setItem(storageKey(userId), JSON.stringify(state))
    return true
  } catch {
    return false
  }
}
