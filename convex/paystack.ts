import { ConvexError } from 'convex/values'
import { parseKobo } from './money'
import type { Kobo } from './money'

export type PaymentMode = 'test' | 'live'

export interface Charge {
  reference: string
  amount: Kobo
  fee: Kobo
  currency: string
  paidAt: number
  mode: PaymentMode
  customer: string
  plan: string | null
}

export function paymentMode(): PaymentMode | null {
  const key = process.env.PAYSTACK_SECRET_KEY ?? ''
  if (key.startsWith('sk_test_')) return 'test'
  const live = process.env.PAYMENTS_LIVE === 'yes'
  return live && key.startsWith('sk_live_') ? 'live' : null
}

export function requirePaymentMode() {
  const mode = paymentMode()
  if (!mode) throw new ConvexError('Payments are not open yet')
  return mode
}

export function field(value: unknown, ...path: string[]): unknown {
  return path.reduce<unknown>(
    (inner, key) =>
      typeof inner === 'object' && inner !== null
        ? (inner as Record<string, unknown>)[key]
        : undefined,
    value,
  )
}

export function textField(value: unknown, ...path: string[]) {
  const found = field(value, ...path)
  return typeof found === 'string' && found ? found : null
}

export async function callPaystack(path: string, body?: object) {
  requirePaymentMode()
  const response = await fetch(`https://api.paystack.co${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
      'content-type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const answer: unknown = await response.json().catch(() => null)
  if (!response.ok || field(answer, 'status') !== true) {
    console.error('paystack', path, response.status, field(answer, 'message'))
    throw new ConvexError('Paystack did not accept this. Try again.')
  }
  return field(answer, 'data')
}

export function readMode(data: unknown): PaymentMode {
  return field(data, 'domain') === 'live' ? 'live' : 'test'
}

export function readCharge(data: unknown): Charge | null {
  const reference = textField(data, 'reference')
  const customer = textField(data, 'customer', 'customer_code')
  const amount = parseKobo(field(data, 'amount'))
  if (!reference || !customer || amount === null) return null
  return {
    reference,
    customer,
    amount,
    fee: parseKobo(field(data, 'fees')) ?? 0n,
    currency: textField(data, 'currency') ?? '',
    paidAt: Date.parse(textField(data, 'paid_at') ?? '') || Date.now(),
    mode: readMode(data),
    plan: textField(data, 'plan', 'plan_code') ?? textField(data, 'plan'),
  }
}

export async function signedByPaystack(body: string, signature: string | null) {
  const secret = process.env.PAYSTACK_SECRET_KEY
  const pairs = /^[0-9a-f]{128}$/.test(signature ?? '')
    ? signature?.match(/../g)
    : null
  if (!secret || !pairs) return false
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-512' },
    false,
    ['verify'],
  )
  return crypto.subtle.verify(
    'HMAC',
    key,
    Uint8Array.from(pairs, (pair) => parseInt(pair, 16)),
    encoder.encode(body),
  )
}
