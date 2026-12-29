export type Kobo = bigint

export const KOBO_PER_USD_CENT: Kobo = 1_500n
export const PREMIUM_MONTHLY: Kobo = 150_000n
export const PREMIUM_YEARLY: Kobo = 1_000_000n
export const MEMBERSHIP_PRICE = PREMIUM_MONTHLY
export const SMALLEST_GIFT: Kobo = 50_000n
export const LARGEST_GIFT: Kobo = 10_000_000n
export const GIFT_PLATFORM_BPS = 500n
export const WHOP_FEE_BPS = 450n
export const WHOP_FEE_FIXED_CENTS: Kobo = 30n
export const PAYSTACK_FEE_BPS = 400n
export const PAYSTACK_FEE_FIXED: Kobo = 10_000n
export const LEGACY_GIFT_COMMISSION_BPS = 2_000n
export const WHOP_GIFT_MIN_CENTS: Kobo = 100n
export const WHOP_GIFT_MAX_CENTS: Kobo = 6_666n
export const WHOP_GIFT_PRESETS = ['2', '5', '10'] as const
export const WHOP_GIFT_DEFAULT = '5'

const BPS = 10_000n

function ceilDiv(value: Kobo, unit: Kobo) {
  return (value + unit - 1n) / unit
}

export function platformFeeOf(gift: Kobo): Kobo {
  return ceilDiv(gift * GIFT_PLATFORM_BPS, BPS)
}

export function giftCharge(gift: Kobo, feeBps: Kobo, fixedFee: Kobo) {
  const platformFee = platformFeeOf(gift)
  const charge = ceilDiv((gift + platformFee + fixedFee) * BPS, BPS - feeBps)
  return { charge, platformFee, estimatedFee: charge - gift - platformFee }
}

export function whopGiftCharge(giftCents: Kobo) {
  const quote = giftCharge(giftCents, WHOP_FEE_BPS, WHOP_FEE_FIXED_CENTS)
  return {
    giftCents,
    chargeCents: quote.charge,
    platformCents: quote.platformFee,
    feeCents: quote.estimatedFee,
  }
}

export function paystackGiftCharge(gift: Kobo) {
  return giftCharge(gift, PAYSTACK_FEE_BPS, PAYSTACK_FEE_FIXED)
}

export function platformFeePercent() {
  return Number(GIFT_PLATFORM_BPS) / 100
}

export function legacyGiftPercent() {
  return Number(LEGACY_GIFT_COMMISSION_BPS) / 100
}

export function legacyGiftShares(amount: Kobo) {
  const commission = (amount * LEGACY_GIFT_COMMISSION_BPS) / BPS
  return { commission, creatorShare: amount - commission }
}

export function settledGiftShares(gift: Kobo, charge: Kobo, fee: Kobo) {
  const platformFee = platformFeeOf(gift)
  const afterFee = charge - fee
  if (afterFee <= 0n) return { commission: 0n, creatorShare: 0n }
  if (afterFee <= gift) return { commission: 0n, creatorShare: afterFee }
  if (afterFee <= gift + platformFee) {
    return { commission: afterFee - gift, creatorShare: gift }
  }
  return { commission: platformFee, creatorShare: afterFee - platformFee }
}

export function refundedGiftShares(
  settled: { creatorShare: Kobo; commission: Kobo },
  refunded: Kobo,
) {
  const total = settled.creatorShare + settled.commission
  if (refunded <= 0n) return settled
  const kept = total > refunded ? total - refunded : 0n
  if (total === 0n) return { commission: 0n, creatorShare: 0n }
  const creatorShare = (settled.creatorShare * kept) / total
  return { commission: kept - creatorShare, creatorShare }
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
