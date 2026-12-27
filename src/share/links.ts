export const WHOP_FOUNDING_URL =
  'https://whop.com/newfound/newfound-founding-premium'

export const FOUNDING_PRICE_TEXT =
  'USD 7, once, for 12 months (about NGN 10,000)'
export const FOUNDING_CARD_NOTE =
  'Card declined? A dollar card such as Grey or Cleva works.'

export function foundingUrl(userId?: string | null) {
  if (!userId) return WHOP_FOUNDING_URL
  return `${WHOP_FOUNDING_URL}?d=${encodeURIComponent(userId)}`
}
