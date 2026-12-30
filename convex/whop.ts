import { v } from 'convex/values'
import { internalMutation } from './_generated/server'
import { PREMIUM_YEAR_TIME } from './membership'
import {
  koboFromUsdCents,
  legacyGiftShares,
  parseKobo,
  settledGiftShares,
} from './money'
import { field, textField } from './paystack'

export function whopGiftMode() {
  return (process.env.WHOP_API_URL ?? '').includes('sandbox') ? 'test' : 'live'
}

export function whopGiftSetup() {
  return {
    apiKey: Boolean(process.env.WHOP_API_KEY),
    accountId: Boolean(process.env.WHOP_ACCOUNT_ID),
    productId: Boolean(process.env.WHOP_GIFT_PRODUCT_ID),
    webhookSecret: Boolean(process.env.WHOP_WEBHOOK_SECRET),
  }
}

export function whopGiftConfig() {
  const apiKey = process.env.WHOP_API_KEY ?? ''
  const accountId = process.env.WHOP_ACCOUNT_ID ?? ''
  const productId = process.env.WHOP_GIFT_PRODUCT_ID ?? ''
  const webhookSecret = process.env.WHOP_WEBHOOK_SECRET ?? ''
  if (!apiKey || !accountId || !productId || !webhookSecret) return null
  return {
    apiKey,
    accountId,
    productId,
    webhookSecret,
    mode: whopGiftMode() as 'test' | 'live',
  }
}

const DAY = 24 * 60 * 60 * 1000
const MAX_SKEW_SECONDS = 300

export interface WhopHeaders {
  id: string | null
  timestamp: string | null
  signature: string | null
}

function base64(bytes: ArrayBuffer) {
  let binary = ''
  for (const byte of new Uint8Array(bytes)) {
    binary += String.fromCharCode(byte)
  }
  return btoa(binary)
}

function sameText(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let index = 0; index < a.length; index += 1) {
    diff |= a.charCodeAt(index) ^ b.charCodeAt(index)
  }
  return diff === 0
}

export async function verifyWhopSignature(
  rawBody: string,
  headers: WhopHeaders,
  secret: string,
  nowMs = Date.now(),
) {
  if (!secret || !headers.id || !headers.timestamp || !headers.signature) {
    return false
  }
  const seconds = Number(headers.timestamp)
  if (!Number.isFinite(seconds)) return false
  if (Math.abs(nowMs / 1000 - seconds) > MAX_SKEW_SECONDS) return false
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signed = `${headers.id}.${headers.timestamp}.${rawBody}`
  const expected = base64(
    await crypto.subtle.sign('HMAC', key, encoder.encode(signed)),
  )
  return headers.signature
    .split(' ')
    .map((part) => part.trim())
    .filter((part) => part.startsWith('v1,'))
    .some((part) => sameText(part.slice(3), expected))
}

function timeMs(value: unknown, fallback: number) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value > 1e12 ? value : value * 1000
  }
  if (typeof value === 'string') {
    const parsed = Date.parse(value)
    if (!Number.isNaN(parsed)) return parsed
    const numeric = Number(value)
    if (Number.isFinite(numeric)) {
      return numeric > 1e12 ? numeric : numeric * 1000
    }
  }
  return fallback
}

function decimalCents(text: string, decimals: number) {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(text)
  if (!match) return null
  const whole = BigInt(match[1] ?? '0')
  const fraction = (match[2] ?? '').slice(0, decimals).padEnd(decimals, '0')
  return whole * 10n ** BigInt(decimals) + BigInt(fraction || '0')
}

function usdCentsOf(value: unknown): bigint | null {
  if (typeof value === 'object' && value !== null) {
    const currency = textField(value, 'currency')
    if (currency && currency.toLowerCase() !== 'usd') return null
    const amount = field(value, 'amount')
    if (typeof amount !== 'string' && typeof amount !== 'number') return null
    const precision = field(value, 'decimals')
    const decimals =
      typeof precision === 'number' &&
      Number.isInteger(precision) &&
      precision >= 0 &&
      precision <= 6
        ? precision
        : 2
    return decimalCents(String(amount), decimals)
  }
  return parseKobo(value)
}

function amountCentsOf(data: unknown) {
  return (
    usdCentsOf(field(data, 'total')) ??
    usdCentsOf(field(data, 'final_amount')) ??
    usdCentsOf(field(data, 'amount')) ??
    usdCentsOf(field(data, 'subtotal')) ??
    0n
  )
}

function feeCentsOf(data: unknown) {
  const total = usdCentsOf(field(data, 'total'))
  const kept = usdCentsOf(field(data, 'amount_after_fees'))
  if (total !== null && kept !== null && total >= kept) return total - kept
  return (
    usdCentsOf(field(data, 'fee')) ??
    usdCentsOf(field(data, 'fees')) ??
    usdCentsOf(field(data, 'whop_fee')) ??
    0n
  )
}

export const whopEvent = v.object({
  event: v.string(),
  paymentId: v.union(v.string(), v.null()),
  membershipId: v.union(v.string(), v.null()),
  userId: v.union(v.string(), v.null()),
  planId: v.union(v.string(), v.null()),
  giftReference: v.union(v.string(), v.null()),
  status: v.union(v.string(), v.null()),
  amountKobo: v.int64(),
  feeKobo: v.int64(),
  paidAt: v.number(),
})

export type WhopEvent = {
  event: string
  paymentId: string | null
  membershipId: string | null
  userId: string | null
  planId: string | null
  giftReference: string | null
  status: string | null
  amountKobo: bigint
  feeKobo: bigint
  paidAt: number
}

export function normalizeWhopEvent(
  message: unknown,
  nowMs = Date.now(),
): WhopEvent | null {
  const event =
    textField(message, 'type') ??
    textField(message, 'event') ??
    textField(message, 'action') ??
    textField(message, 'event_type')
  if (!event) return null
  const data = field(message, 'data') ?? message
  const membership = field(data, 'membership')
  const membershipObject =
    typeof membership === 'object' && membership !== null ? membership : data
  const isMembershipEvent = event.startsWith('membership.')
  const isPaymentEvent = event.startsWith('payment.')
  const membershipId = isMembershipEvent
    ? (textField(data, 'id') ?? textField(data, 'membership_id'))
    : (textField(data, 'membership_id') ??
      (typeof membership === 'string' ? membership : null) ??
      textField(membershipObject, 'id'))
  const userId =
    textField(membershipObject, 'metadata', 'userId') ??
    textField(membershipObject, 'metadata', 'user_id') ??
    textField(data, 'metadata', 'userId') ??
    textField(data, 'metadata', 'user_id') ??
    textField(membership, 'metadata', 'userId')
  const planId =
    textField(data, 'plan_id') ??
    textField(data, 'variant_id') ??
    textField(data, 'plan', 'id') ??
    textField(membershipObject, 'plan_id') ??
    textField(membershipObject, 'variant_id') ??
    textField(membership, 'plan_id')
  const metadataKind =
    textField(data, 'metadata', 'kind') ??
    textField(membershipObject, 'metadata', 'kind') ??
    textField(membership, 'metadata', 'kind')
  const metadataReference =
    textField(data, 'metadata', 'reference') ??
    textField(membershipObject, 'metadata', 'reference') ??
    textField(membership, 'metadata', 'reference')
  const giftReference =
    metadataKind === 'gift' && metadataReference ? metadataReference : null
  const paymentId = isPaymentEvent
    ? (textField(data, 'id') ?? textField(data, 'payment_id'))
    : null
  const status = textField(data, 'status')
  const paidAt = timeMs(
    field(data, 'paid_at') ??
      field(data, 'created_at') ??
      field(data, 'createdAt'),
    nowMs,
  )
  const amountKobo = isPaymentEvent ? koboFromUsdCents(amountCentsOf(data)) : 0n
  const feeKobo = isPaymentEvent ? koboFromUsdCents(feeCentsOf(data)) : 0n
  return {
    event,
    paymentId,
    membershipId,
    userId,
    planId,
    giftReference,
    status,
    amountKobo,
    feeKobo,
    paidAt,
  }
}

function paymentEventOf(payment: unknown) {
  const status = textField(payment, 'status')
  const substatus = textField(payment, 'substatus')
  if (status === 'paid' || substatus === 'succeeded') return 'payment.succeeded'
  if (
    status === 'void' ||
    status === 'uncollectible' ||
    substatus === 'failed'
  ) {
    return 'payment.failed'
  }
  return 'payment.pending'
}

export function normalizeWhopPayment(payment: unknown, nowMs = Date.now()) {
  return normalizeWhopEvent(
    { type: paymentEventOf(payment), data: payment },
    nowMs,
  )
}

const STATUS_MAP: Record<string, 'active' | 'failing' | 'stopping' | 'ended'> =
  {
    active: 'active',
    trialing: 'active',
    past_due: 'failing',
    unpaid: 'failing',
    failing: 'failing',
    canceled: 'stopping',
    cancelled: 'stopping',
    expired: 'ended',
    ended: 'ended',
  }

export const applyGiftEvent = internalMutation({
  args: whopEvent.fields,
  handler: async (ctx, args) => {
    if (!args.giftReference) return { handled: false }
    const payment = await ctx.db
      .query('payments')
      .withIndex('by_reference', (q) =>
        q.eq('reference', args.giftReference ?? ''),
      )
      .unique()
    if (
      !payment ||
      payment.provider !== 'whop' ||
      (payment.kind !== 'tip' && payment.kind !== 'personal')
    ) {
      return { handled: false }
    }
    if (args.event === 'payment.failed') {
      if (payment.status === 'started') {
        await ctx.db.patch(payment._id, { status: 'failed' })
      }
      return { handled: true }
    }
    if (args.event !== 'payment.succeeded') return { handled: false }
    if (payment.status === 'paid' || payment.status === 'refunded') {
      return { handled: true, duplicate: true }
    }
    if (payment.status !== 'started' || !args.paymentId) {
      return { handled: false }
    }
    const expected = payment.chargeAmount ?? payment.amount
    if (args.amountKobo !== expected) {
      console.error('gift payment does not match', args.giftReference)
      return { handled: false }
    }
    const shares =
      payment.chargeAmount === undefined
        ? legacyGiftShares(payment.amount)
        : settledGiftShares(payment.amount, payment.chargeAmount, args.feeKobo)
    await ctx.db.patch(payment._id, {
      status: 'paid',
      fee: args.feeKobo,
      paidAt: args.paidAt,
      whopPaymentId: args.paymentId,
      commission: shares.commission,
      creatorShare: shares.creatorShare,
    })
    return { handled: true }
  },
})

export const applyEvent = internalMutation({
  args: whopEvent.fields,
  handler: async (ctx, args) => {
    if (
      args.event === 'membership.updated' ||
      args.event === 'payment.failed'
    ) {
      if (!args.membershipId) return { handled: false }
      const row = await ctx.db
        .query('memberships')
        .withIndex('by_customer', (q) =>
          q.eq('customer', args.membershipId ?? ''),
        )
        .unique()
      if (!row || row.mode !== 'live') return { handled: false }
      if (args.event === 'payment.failed') {
        if (row.status !== 'ended') {
          await ctx.db.patch(row._id, { status: 'failing' })
        }
        return { handled: true }
      }
      const next = STATUS_MAP[args.status ?? '']
      if (next && next !== row.status) {
        await ctx.db.patch(row._id, { status: next })
      }
      return { handled: true }
    }
    if (
      args.event !== 'membership.activated' &&
      args.event !== 'payment.succeeded'
    ) {
      return { handled: false }
    }
    if (args.event === 'payment.succeeded' && args.paymentId) {
      const existing = await ctx.db
        .query('payments')
        .withIndex('by_reference', (q) =>
          q.eq('reference', args.paymentId ?? ''),
        )
        .unique()
      if (existing) return { handled: false, duplicate: true }
      await ctx.db.insert('payments', {
        reference: args.paymentId,
        kind: 'membership',
        term: 'yearly',
        status: 'paid',
        mode: 'live',
        userId: args.userId ?? undefined,
        amount: args.amountKobo,
        fee: args.feeKobo,
        createdAt: Date.now(),
        paidAt: args.paidAt,
      })
    }
    if (!args.userId || !args.membershipId) return { handled: true }
    const existing = await ctx.db
      .query('memberships')
      .withIndex('by_customer', (q) =>
        q.eq('customer', args.membershipId ?? ''),
      )
      .unique()
    if (
      existing &&
      existing.mode === 'live' &&
      existing.status === 'active' &&
      existing.paidUntil >= args.paidAt + PREMIUM_YEAR_TIME - DAY
    ) {
      return { handled: true, duplicate: true }
    }
    const from = existing
      ? Math.max(existing.paidUntil, args.paidAt)
      : args.paidAt
    const paid = {
      userId: args.userId,
      subscription: args.membershipId,
      status: 'active' as const,
      paidUntil: from + PREMIUM_YEAR_TIME,
    }
    if (existing) {
      await ctx.db.patch(existing._id, paid)
    } else {
      await ctx.db.insert('memberships', {
        customer: args.membershipId,
        mode: 'live',
        ...paid,
      })
    }
    return { handled: true }
  },
})
