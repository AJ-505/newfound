export type Kobo = bigint

export const KOBO_PER_USD_CENT: Kobo = 1_500n
export const PREMIUM_MONTHLY: Kobo = 150_000n
export const PREMIUM_YEARLY: Kobo = 1_000_000n
export const MEMBERSHIP_PRICE = PREMIUM_MONTHLY
export const SMALLEST_GIFT: Kobo = 50_000n
export const LARGEST_GIFT: Kobo = 10_000_000n
export const GIFT_COMMISSION_BPS = 2_000n
export const WHOP_GIFT_MIN_CENTS: Kobo = 100n
export const WHOP_GIFT_MAX_CENTS: Kobo = 6_666n
export const WHOP_GIFT_PRESETS = ['2', '5', '10'] as const
export const WHOP_GIFT_DEFAULT = '5'

export function commissionOf(
  amount: Kobo,
  basisPoints: Kobo = GIFT_COMMISSION_BPS,
): Kobo {
  return (amount * basisPoints) / 10_000n
}

export function creatorShareOf(
  amount: Kobo,
  basisPoints: Kobo = GIFT_COMMISSION_BPS,
): Kobo {
  return amount - commissionOf(amount, basisPoints)
}

export function commissionPercent(basisPoints: Kobo = GIFT_COMMISSION_BPS) {
  return Number(basisPoints) / 100
}

export function giftShares(amount: Kobo) {
  const commission = commissionOf(amount)
  return { commission, creatorShare: amount - commission }
}

export function parseKobo(value: unknown): Kobo | null {
  const digits = String(value)
  return /^\d{1,15}$/.test(digits) ? BigInt(digits) : null
}

export function parseNaira(text: string): Kobo | null {
  const match = /^₦?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?$/.exec(
    text.replace(/\s/g, ''),
  )
  if (!match) return null
  const naira = (match[1] ?? '').replaceAll(',', '')
  const kobo = (match[2] ?? '').padEnd(2, '0')
  return parseKobo(naira + kobo)
}

export function showNaira(amount: Kobo) {
  const naira = `₦${(amount / 100n).toLocaleString('en-US')}`
  const kobo = amount % 100n
  return kobo === 0n ? naira : `${naira}.${String(kobo).padStart(2, '0')}`
}

export function parseUsdCents(text: string): Kobo | null {
  const match = /^\$?(\d{1,3})(?:\.(\d{1,2}))?$/.exec(
    text.replace(/[\s,]/g, ''),
  )
  if (!match) return null
  const dollars = BigInt(match[1] ?? '0')
  const fraction = (match[2] ?? '').padEnd(2, '0')
  return dollars * 100n + BigInt(fraction || '0')
}

export function showUsd(cents: Kobo) {
  const dollars = `$${(cents / 100n).toLocaleString('en-US')}`
  const rest = cents % 100n
  return rest === 0n ? dollars : `${dollars}.${String(rest).padStart(2, '0')}`
}

export function usdPrice(cents: Kobo) {
  return Number(cents) / 100
}

export function koboFromUsdCents(cents: Kobo): Kobo {
  return cents * KOBO_PER_USD_CENT
}
