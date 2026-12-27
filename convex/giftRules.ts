export const GIFT_RULES = {
  baseThreshold: 62,
  resistanceMax: 90,
  resistanceDecayPerDay: 9,
  resistancePerPrompt: 22,
  resistancePerGift: 48,
  resistancePerNotNow: 10,
  resistancePerQuiet: 30,
  quietDays: 7,
  postGiftQuietHours: 72,
  creatorQuietDays: 14,
  minLifetimePlays: 2,
  quietStartHour: 22,
  quietEndHour: 7,
  capPerSession: 1,
  capPerDay: 1,
  capPerWeek: 2,
  capPerMonth: 5,
  capCreatorPerWeek: 1,
  capCreatorPerMonth: 3,
  affinityStep: 3,
  affinityMax: 18,
  peakBonus: 6,
  cardVisibleMs: 12000,
  wallRecentCount: 8,
  giftListMax: 50,
  publicNameMin: 2,
  publicNameMax: 24,
  thanksNoteMax: 160,
  hourMs: 3_600_000,
  dayMs: 86_400_000,
} as const

export const MOMENT_BASE = { RITUAL: 47, OBSESSION: 46, BINGE: 50 } as const
export const MOMENT_STEPS = {
  RITUAL: [3, 6],
  OBSESSION: [4, 8],
  BINGE: [3, 6],
} as const
export type MomentId = keyof typeof MOMENT_BASE
export const MOMENTS: readonly MomentId[] = ['RITUAL', 'OBSESSION', 'BINGE']

const NAME_CHARS = /^[\p{L}\p{N} '._-]+$/u
const BLOCKED_NAME = /[@/\\]|https?:|www\.|\.(com|net|org|ng|io)\b/i

export function cleanPublicName(text: string): string | null {
  const name = text.trim().replace(/\s+/g, ' ')
  if (name.length < GIFT_RULES.publicNameMin) return null
  if (name.length > GIFT_RULES.publicNameMax) return null
  if (!NAME_CHARS.test(name)) return null
  if (BLOCKED_NAME.test(name)) return null
  if ((name.match(/\d/g) ?? []).length >= 7) return null
  return name
}

export function cleanThanksNote(text: string | undefined): string | undefined {
  if (text === undefined) return undefined
  const note = text.trim().replace(/\s+/g, ' ')
  if (!note) return undefined
  if (note.length > GIFT_RULES.thanksNoteMax) return undefined
  return note
}

const REFERRER_CHARS = /^[a-z0-9][a-z0-9_-]{0,39}$/

export function cleanReferrer(text: string | undefined): string | undefined {
  if (!text) return undefined
  const referrer = text.trim().toLowerCase()
  return REFERRER_CHARS.test(referrer) ? referrer : undefined
}
