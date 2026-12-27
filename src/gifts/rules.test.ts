import { describe, expect, test } from 'vitest'
import {
  activeGiftLine,
  badgeFor,
  evaluateFinish,
  freshState,
  momentCandidates,
  noteMuteCreator,
  noteNotNow,
  noteOptOut,
  noteQuiet,
  setOptedOut,
  syncGifts,
} from './rules'
import type {
  FinishedSong,
  GiftHistoryItem,
  GiftState,
  SessionFinish,
  ViewerFinish,
} from './rules'

const NOW = Date.UTC(2027, 0, 5, 12, 0, 0)
const DAY = 86_400_000
const creatorId = 'ada'
const workId = 'ada-1'

const finished = (
  at = NOW,
  more: Partial<FinishedSong> = {},
): FinishedSong => ({
  creatorId,
  creatorName: 'Ada',
  workId,
  workTitle: 'First Song',
  at,
  sample: false,
  ...more,
})

const sessionOf = (count: number, work = workId, at = NOW): SessionFinish[] =>
  Array.from({ length: count }, (_, index) => ({
    creatorId,
    workId: work,
    at: at - index * 1000,
  }))

const baseInput = (state: GiftState, session: SessionFinish[]) => ({
  state,
  events: [] as ViewerFinish[],
  session,
  finished: finished(),
  premium: false,
  ownCreatorId: null,
  invitedThisSession: false,
  localHour: 12,
  ad: false,
})

describe('gift moment rules', () => {
  test('fresh state is empty and off by default', () => {
    const state = freshState(NOW)
    expect(state).toMatchObject({
      R: 0,
      optedOut: false,
      prompts: [],
      knownGifts: [],
    })
  })

  test('the third full play prompts RITUAL 3 at score 62 and raises resistance', () => {
    const result = evaluateFinish(baseInput(freshState(NOW), sessionOf(3)))
    expect(result.card).toMatchObject({ moment: 'RITUAL', step: 3, score: 62 })
    expect(result.state.R).toBe(22)
    expect(result.state.prompts).toHaveLength(1)
  })

  test('the second play does not trigger a moment', () => {
    const result = evaluateFinish(baseInput(freshState(NOW), sessionOf(2)))
    expect(result.card).toBeNull()
  })

  test('six plays trigger RITUAL 6 at score 71', () => {
    const result = evaluateFinish(baseInput(freshState(NOW), sessionOf(6)))
    expect(result.card).toMatchObject({ moment: 'RITUAL', step: 6, score: 71 })
  })

  test('four and eight loops of one work trigger OBSESSION', () => {
    const four = evaluateFinish(baseInput(freshState(NOW), sessionOf(4)))
    expect(four.card).toMatchObject({ moment: 'OBSESSION', step: 4, score: 64 })
    const eight = evaluateFinish(baseInput(freshState(NOW), sessionOf(8)))
    expect(eight.card).toMatchObject({
      moment: 'OBSESSION',
      step: 8,
      score: 70,
    })
  })

  test('three distinct works trigger BINGE, but a repeated work does not', () => {
    const works: SessionFinish[] = ['w1', 'w2', 'w3'].map((work) => ({
      creatorId,
      workId: work,
      at: NOW,
    }))
    const candidates = momentCandidates(
      [],
      works,
      finished(NOW, { workId: works[2]?.workId ?? 'w3' }),
    )
    expect(candidates[0]).toMatchObject({ moment: 'BINGE', step: 3, score: 65 })
    const old = [{ creatorId, workId: 'w3', type: 'finish', at: NOW - 9 * DAY }]
    const blocked = momentCandidates(
      old,
      works,
      finished(NOW, { workId: 'w3' }),
    )
    expect(blocked.some((item) => item.moment === 'BINGE')).toBe(false)
  })

  test('score gate: R 22 blocks the next day, then decay lets it pass', () => {
    const state = { ...freshState(NOW), R: 22, rAt: NOW }
    const dayLater = NOW + DAY
    const session = sessionOf(3, workId, dayLater)
    const input = {
      ...baseInput(state, session),
      finished: finished(dayLater),
    }
    const blocked = evaluateFinish(input)
    expect(blocked.card).toBeNull()
    expect(blocked.state.R).toBe(13)
    const threeDays = NOW + 3 * DAY
    const later = evaluateFinish({
      ...baseInput(
        { ...freshState(NOW), R: 22, rAt: NOW },
        sessionOf(3, workId, threeDays),
      ),
      finished: finished(threeDays),
    })
    expect(later.card?.moment).toBe('RITUAL')
  })

  test('Premium listeners are asked with the same rules', () => {
    const state = freshState(NOW)
    const session = sessionOf(3)
    expect(
      evaluateFinish({ ...baseInput(state, session), premium: true }).card,
    ).toMatchObject({ moment: 'RITUAL', step: 3 })
    expect(
      evaluateFinish({ ...baseInput(state, session), premium: undefined }).card,
    ).toMatchObject({ moment: 'RITUAL', step: 3 })
    expect(
      evaluateFinish({
        ...baseInput(state, session),
        premium: true,
        invitedThisSession: true,
      }).card,
    ).toBeNull()
  })

  test('samples, own page, ads and quiet hours block', () => {
    const state = freshState(NOW)
    const session = sessionOf(3)
    expect(
      evaluateFinish({
        ...baseInput(state, session),
        finished: finished(NOW, { sample: true }),
      }).card,
    ).toBeNull()
    expect(
      evaluateFinish({ ...baseInput(state, session), ownCreatorId: creatorId })
        .card,
    ).toBeNull()
    expect(
      evaluateFinish({ ...baseInput(state, session), ad: true }).card,
    ).toBeNull()
    for (const hour of [22, 6.99, 0]) {
      expect(
        evaluateFinish({ ...baseInput(state, session), localHour: hour }).card,
      ).toBeNull()
    }
    for (const hour of [7, 21.99]) {
      expect(
        evaluateFinish({ ...baseInput(state, session), localHour: hour }).card,
      ).not.toBeNull()
    }
  })

  test('one prompt per session and caps block a second prompt', () => {
    const first = evaluateFinish(baseInput(freshState(NOW), sessionOf(3)))
    expect(first.card).not.toBeNull()
    const second = evaluateFinish({
      ...baseInput(first.state, sessionOf(3, 'other-work')),
      finished: finished(NOW, { workId: 'other-work' }),
    })
    expect(second.card).toBeNull()
    const invited = evaluateFinish({
      ...baseInput(freshState(NOW), sessionOf(3)),
      invitedThisSession: true,
    })
    expect(invited.card).toBeNull()
  })

  test('actions change state and never mutate the input', () => {
    const state = freshState(NOW)
    const notNow = noteNotNow(state, creatorId, NOW)
    expect(notNow.R).toBe(10)
    expect(notNow.creatorQuietUntil[creatorId]).toBe(NOW + 14 * DAY)
    expect(state.R).toBe(0)
    const quiet = noteQuiet(state, NOW)
    expect(quiet.R).toBe(30)
    expect(quiet.quietUntil).toBe(NOW + 7 * DAY)
    const muted = noteMuteCreator(state, creatorId)
    expect(muted.mutedCreators).toEqual([creatorId])
    expect(noteOptOut(state).optedOut).toBe(true)
    expect(setOptedOut(noteOptOut(state), false).optedOut).toBe(false)
  })

  test('syncGifts applies a gift once and sets quiet windows', () => {
    const gifts: GiftHistoryItem[] = [
      { creatorId, kind: 'tip', paidAt: NOW - 3_600_000 },
    ]
    const first = syncGifts(freshState(NOW - DAY), gifts, NOW)
    expect(first.newGift).toBe(true)
    expect(first.state.R).toBe(48)
    expect(first.state.quietUntil).toBe(NOW - 3_600_000 + 72 * 3_600_000)
    expect(first.state.creatorQuietUntil[creatorId]).toBe(
      NOW - 3_600_000 + 14 * DAY,
    )
    const second = syncGifts(first.state, gifts, NOW)
    expect(second.newGift).toBe(false)
    expect(second.state.R).toBe(48)
  })

  test('a gift after a prompt adds resistance and blocks for 72 hours', () => {
    const state = { ...freshState(NOW), R: 22 }
    const gifts: GiftHistoryItem[] = [
      { creatorId, kind: 'personal', paidAt: NOW },
    ]
    const synced = syncGifts(state, gifts, NOW)
    expect(synced.state.R).toBe(70)
    const blocked = evaluateFinish({
      ...baseInput(synced.state, sessionOf(6)),
      localHour: 12,
    })
    expect(blocked.card).toBeNull()
  })

  test('badges and the private giver line', () => {
    expect(badgeFor(0)).toBeNull()
    expect(badgeFor(1)).toBe('First gift')
    expect(badgeFor(2)).toBe('First gift')
    expect(badgeFor(3)).toBe('Supporter')
    expect(badgeFor(9)).toBe('Supporter')
    expect(badgeFor(10)).toBe('Patron')
    const one: GiftHistoryItem[] = [{ creatorId, kind: 'tip', paidAt: NOW }]
    expect(activeGiftLine('Ada', one, creatorId, NOW)).toBe(
      'You gave Ada a gift. Thank you.',
    )
    const two: GiftHistoryItem[] = [
      ...one,
      { creatorId, kind: 'tip', paidAt: NOW },
    ]
    expect(activeGiftLine('Ada', two, creatorId, NOW)).toBe(
      'You have given Ada gifts 2 times. Thank you.',
    )
    expect(activeGiftLine('Ada', one, creatorId, NOW + 8 * DAY)).toBeNull()
  })
})
