import { GIFT_RULES, MOMENT_BASE, MOMENTS } from '../../convex/giftRules'
import type { MomentId } from '../../convex/giftRules'

export type PromptRecord = { at: number; creatorId: string; moment: MomentId }
export type GiftState = {
  version: 1
  R: number
  rAt: number
  quietUntil: number
  creatorQuietUntil: Record<string, number>
  mutedCreators: string[]
  prompts: PromptRecord[]
  knownGifts: string[]
  optedOut: boolean
}
export type SessionFinish = { creatorId: string; workId: string; at: number }
export type FinishedSong = {
  creatorId: string
  creatorName: string
  workId: string
  workTitle: string
  at: number
  sample: boolean
}
export type GiftHistoryItem = {
  creatorId: string
  kind: 'tip' | 'personal'
  paidAt: number
}
export type ViewerFinish = {
  creatorId: string
  workId: string | null
  type: string
  at: number
}
export type Candidate = {
  moment: MomentId
  step: number
  creatorId: string
  creatorName: string
  workTitle: string
  score: number
  at: number
}
export type GiftCard = Candidate

const HOUR = GIFT_RULES.hourMs
const DAY = GIFT_RULES.dayMs

export function freshState(now: number): GiftState {
  return {
    version: 1,
    R: 0,
    rAt: now,
    quietUntil: 0,
    creatorQuietUntil: {},
    mutedCreators: [],
    prompts: [],
    knownGifts: [],
    optedOut: false,
  }
}

export function badgeFor(
  count: number,
): 'First gift' | 'Supporter' | 'Patron' | null {
  if (count <= 0) return null
  if (count <= 2) return 'First gift'
  if (count <= 9) return 'Supporter'
  return 'Patron'
}

export function localHourOf(now: number) {
  const date = new Date(now)
  return date.getHours() + date.getMinutes() / 60
}

export function playCounts(
  events: readonly ViewerFinish[],
  session: readonly SessionFinish[],
  now: number,
  windowMs: number,
): Map<string, { creatorId: string; count: number }> {
  const from = now - windowMs
  const perWork = new Map<
    string,
    Map<number, { server: number; session: number }>
  >()
  const creatorOf = new Map<string, string>()
  const bump = (
    workId: string,
    creatorId: string,
    at: number,
    kind: 'server' | 'session',
  ) => {
    if (at < from || at > now) return
    const day = Math.floor(at / DAY)
    let days = perWork.get(workId)
    if (!days) {
      days = new Map()
      perWork.set(workId, days)
    }
    const slot = days.get(day) ?? { server: 0, session: 0 }
    slot[kind] += 1
    days.set(day, slot)
    if (!creatorOf.has(workId)) creatorOf.set(workId, creatorId)
  }
  for (const event of events) {
    if (event.type !== 'finish' || event.workId === null) continue
    bump(event.workId, event.creatorId, event.at, 'server')
  }
  for (const item of session) {
    bump(item.workId, item.creatorId, item.at, 'session')
  }
  const counts = new Map<string, { creatorId: string; count: number }>()
  for (const [workId, days] of perWork) {
    let count = 0
    for (const slot of days.values()) {
      count += Math.max(slot.server, slot.session)
    }
    counts.set(workId, { creatorId: creatorOf.get(workId) ?? '', count })
  }
  return counts
}

const totalFor = (
  counts: ReadonlyMap<string, { creatorId: string; count: number }>,
  creatorId: string,
) => {
  let total = 0
  for (const entry of counts.values()) {
    if (entry.creatorId === creatorId) total += entry.count
  }
  return total
}

const distinctFor = (
  counts: ReadonlyMap<string, { creatorId: string; count: number }>,
  creatorId: string,
) => {
  let total = 0
  for (const entry of counts.values()) {
    if (entry.creatorId === creatorId && entry.count > 0) total += 1
  }
  return total
}

export function scoreOf(moment: MomentId, affinity: number) {
  return Math.min(100, MOMENT_BASE[moment] + affinity + GIFT_RULES.peakBonus)
}

export function momentCandidates(
  events: readonly ViewerFinish[],
  session: readonly SessionFinish[],
  finished: FinishedSong,
): Candidate[] {
  const now = finished.at
  const counts7 = playCounts(events, session, now, 7 * DAY)
  const counts30 = playCounts(events, session, now, 30 * DAY)
  const previous7 = playCounts(events, session, now - 7 * DAY, 7 * DAY)
  const creatorId = finished.creatorId
  const f7c = totalFor(counts7, creatorId)
  const f30c = totalFor(counts30, creatorId)
  const f7w = counts7.get(finished.workId)?.count ?? 0
  const prev7w = previous7.get(finished.workId)?.count ?? 0
  const distinct7 = distinctFor(counts7, creatorId)
  const affinity = Math.min(
    GIFT_RULES.affinityMax,
    GIFT_RULES.affinityStep * f30c,
  )
  const candidates: Candidate[] = []
  const add = (moment: MomentId, step: number, workTitle: string) => {
    candidates.push({
      moment,
      step,
      creatorId,
      creatorName: finished.creatorName,
      workTitle,
      score: scoreOf(moment, affinity),
      at: now,
    })
  }
  const otherTitle = finished.workTitle || finished.creatorName
  if (f7c === 3 || f7c === 6) add('RITUAL', f7c, otherTitle)
  if (f7w === 4 || f7w === 8) add('OBSESSION', f7w, finished.workTitle)
  if (prev7w === 0 && (distinct7 === 3 || distinct7 === 6)) {
    add('BINGE', distinct7, otherTitle)
  }
  return candidates.sort(
    (a, b) =>
      b.score - a.score ||
      f30c - f30c ||
      a.creatorId.localeCompare(b.creatorId),
  )
}

export function evaluateFinish(input: {
  state: GiftState
  events: readonly ViewerFinish[]
  session: readonly SessionFinish[]
  finished: FinishedSong
  premium: boolean | undefined
  ownCreatorId: string | null
  invitedThisSession: boolean
  localHour: number
  ad: boolean
}): { state: GiftState; card: Candidate | null } {
  const {
    state,
    events,
    session,
    finished,
    ownCreatorId,
    invitedThisSession,
    localHour,
    ad,
  } = input
  const blocked = { state, card: null }
  const now = finished.at
  if (state.optedOut) return blocked
  if (finished.sample || finished.creatorId === ownCreatorId) return blocked
  if (ad) return blocked
  const candidates = momentCandidates(events, session, finished)
  const best = candidates[0]
  if (!best) return blocked
  const lifetime = totalFor(
    playCounts(events, session, now, now + DAY),
    finished.creatorId,
  )
  if (lifetime < GIFT_RULES.minLifetimePlays) return blocked
  const elapsed = Math.max(0, now - state.rAt)
  const decayed = Math.max(
    0,
    state.R - (GIFT_RULES.resistanceDecayPerDay * elapsed) / DAY,
  )
  const afterDecay: GiftState = { ...state, R: decayed, rAt: now }
  if (best.score < GIFT_RULES.baseThreshold + decayed) {
    return { state: afterDecay, card: null }
  }
  if (
    localHour < GIFT_RULES.quietEndHour ||
    localHour >= GIFT_RULES.quietStartHour
  ) {
    return { state: afterDecay, card: null }
  }
  if (now < state.quietUntil) return { state: afterDecay, card: null }
  if (
    now < (state.creatorQuietUntil[finished.creatorId] ?? 0) ||
    state.mutedCreators.includes(finished.creatorId)
  ) {
    return { state: afterDecay, card: null }
  }
  const prompts = state.prompts
  const within = (span: number, creatorId?: string) =>
    prompts.filter(
      (prompt) =>
        prompt.at > now - span &&
        (creatorId === undefined || prompt.creatorId === creatorId),
    ).length
  if (within(DAY) >= GIFT_RULES.capPerDay) {
    return { state: afterDecay, card: null }
  }
  if (within(7 * DAY) >= GIFT_RULES.capPerWeek) {
    return { state: afterDecay, card: null }
  }
  if (within(30 * DAY) >= GIFT_RULES.capPerMonth) {
    return { state: afterDecay, card: null }
  }
  if (within(7 * DAY, finished.creatorId) >= GIFT_RULES.capCreatorPerWeek) {
    return { state: afterDecay, card: null }
  }
  if (within(30 * DAY, finished.creatorId) >= GIFT_RULES.capCreatorPerMonth) {
    return { state: afterDecay, card: null }
  }
  if (invitedThisSession) return { state: afterDecay, card: null }
  const next: GiftState = {
    ...afterDecay,
    R: Math.min(
      GIFT_RULES.resistanceMax,
      decayed + GIFT_RULES.resistancePerPrompt,
    ),
    prompts: [
      ...prompts.filter((prompt) => prompt.at > now - 30 * DAY),
      { at: now, creatorId: finished.creatorId, moment: best.moment },
    ],
  }
  return { state: next, card: best }
}

export function syncGifts(
  state: GiftState,
  gifts: readonly GiftHistoryItem[],
  _now: number,
): { state: GiftState; newGift: boolean } {
  const known = [...state.knownGifts]
  let changed = false
  let R = state.R
  let rAt = state.rAt
  let quietUntil = state.quietUntil
  const creatorQuietUntil = { ...state.creatorQuietUntil }
  const ordered = [...gifts].sort((a, b) => a.paidAt - b.paidAt)
  for (const gift of ordered) {
    const key = `${gift.creatorId}:${gift.paidAt}`
    if (known.includes(key)) continue
    changed = true
    const t = gift.paidAt
    if (t > rAt) {
      R = Math.max(0, R - (GIFT_RULES.resistanceDecayPerDay * (t - rAt)) / DAY)
      rAt = Math.max(rAt, t)
    }
    R = Math.min(GIFT_RULES.resistanceMax, R + GIFT_RULES.resistancePerGift)
    quietUntil = Math.max(quietUntil, t + GIFT_RULES.postGiftQuietHours * HOUR)
    creatorQuietUntil[gift.creatorId] = Math.max(
      creatorQuietUntil[gift.creatorId] ?? 0,
      t + GIFT_RULES.creatorQuietDays * DAY,
    )
    known.push(key)
  }
  if (!changed) return { state, newGift: false }
  return {
    state: {
      ...state,
      R,
      rAt,
      quietUntil,
      creatorQuietUntil,
      knownGifts: known.slice(-GIFT_RULES.giftListMax),
    },
    newGift: true,
  }
}

export function noteNotNow(
  state: GiftState,
  creatorId: string,
  now: number,
): GiftState {
  return {
    ...state,
    R: Math.min(
      GIFT_RULES.resistanceMax,
      state.R + GIFT_RULES.resistancePerNotNow,
    ),
    rAt: now,
    creatorQuietUntil: {
      ...state.creatorQuietUntil,
      [creatorId]: Math.max(
        state.creatorQuietUntil[creatorId] ?? 0,
        now + GIFT_RULES.creatorQuietDays * DAY,
      ),
    },
  }
}

export function noteQuiet(state: GiftState, now: number): GiftState {
  return {
    ...state,
    quietUntil: Math.max(state.quietUntil, now + GIFT_RULES.quietDays * DAY),
    R: Math.min(
      GIFT_RULES.resistanceMax,
      state.R + GIFT_RULES.resistancePerQuiet,
    ),
    rAt: now,
  }
}

export function noteMuteCreator(
  state: GiftState,
  creatorId: string,
): GiftState {
  if (state.mutedCreators.includes(creatorId)) return state
  return { ...state, mutedCreators: [...state.mutedCreators, creatorId] }
}

export function noteOptOut(state: GiftState): GiftState {
  return { ...state, optedOut: true }
}

export function setOptedOut(state: GiftState, optedOut: boolean): GiftState {
  return { ...state, optedOut }
}

export function activeGiftLine(
  creatorName: string,
  gifts: readonly GiftHistoryItem[],
  creatorId: string,
  now: number,
): string | null {
  const mine = gifts.filter((gift) => gift.creatorId === creatorId)
  if (mine.length === 0) return null
  const newest = Math.max(...mine.map((gift) => gift.paidAt))
  if (now - newest >= 7 * DAY) return null
  if (mine.length === 1) return `You gave ${creatorName} a gift. Thank you.`
  return `You have given ${creatorName} gifts ${mine.length} times. Thank you.`
}

export const MOMENT_IDS = MOMENTS
