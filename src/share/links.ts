export const SITE_URL = 'https://newfound-app.vercel.app'

const DEFAULT_WHOP_FOUNDING_URL =
  'https://whop.com/newfound/newfound-founding-premium'

function foundingBase() {
  const value = import.meta.env.VITE_WHOP_FOUNDING_URL as string | undefined
  return value && /^https:\/\/\S+$/.test(value.trim())
    ? value.trim()
    : DEFAULT_WHOP_FOUNDING_URL
}

export const WHOP_FOUNDING_URL = foundingBase()
export const FOUNDING_PRICE_TEXT =
  'USD 7, once, for 12 months (about NGN 10,000)'
export const FOUNDING_CARD_NOTE =
  'Card declined? A dollar card such as Grey or Cleva works.'

export function foundingUrl(userId?: string | null) {
  if (!userId) return WHOP_FOUNDING_URL
  const separator = WHOP_FOUNDING_URL.includes('?') ? '&' : '?'
  return `${WHOP_FOUNDING_URL}${separator}d=${encodeURIComponent(userId)}`
}

export function giftPath(creatorId: string, referrer?: string | null) {
  const base = `/gift/to/${encodeURIComponent(creatorId)}`
  const ref = referrer?.trim()
  return ref ? `${base}?ref=${encodeURIComponent(ref)}` : base
}

export function giftUrl(creatorId: string, referrer?: string | null) {
  return `${SITE_URL}${giftPath(creatorId, referrer)}`
}

export function whatsappShareUrl(message: string) {
  return `https://wa.me/?text=${encodeURIComponent(message)}`
}
