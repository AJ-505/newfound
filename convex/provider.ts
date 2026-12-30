import { ConvexError } from 'convex/values'
import { callPaystack, field, paymentMode, textField } from './paystack'
import type { PaymentMode } from './paystack'
import { usdPrice } from './money'
import type { Kobo } from './money'
import { whopGiftConfig } from './whop'

export interface CheckoutRequest {
  reference: string
  amount: Kobo
  email: string
  plan?: string
}

const RETURN_URL = 'https://newfound-app.vercel.app/paid'
const WHOP_API_BASE = 'https://api.whop.com/api/v1'
const WHOP_API_VERSION = '2026-12-23'

export function giftLedgerMode(): PaymentMode | null {
  const paystack = paymentMode()
  const whop = whopGiftConfig()
  if (paystack === 'live' || whop?.mode === 'live') return 'live'
  if (paystack === 'test' || whop?.mode === 'test') return 'test'
  return null
}

export async function checkoutUrl(request: CheckoutRequest): Promise<string> {
  const data = await callPaystack('/transaction/initialize', {
    email: request.email,
    amount: String(request.amount),
    currency: 'NGN',
    reference: request.reference,
    callback_url: RETURN_URL,
    ...(request.plan ? { plan: request.plan, channels: ['card'] } : {}),
  })
  const url = textField(data, 'authorization_url')
  if (!url) throw new ConvexError('Paystack did not open. Try again.')
  return url
}

export interface WhopGiftRequest {
  reference: string
  creatorId: string
  creatorName: string
  cents: Kobo
}

function whopBase() {
  return (process.env.WHOP_API_URL ?? WHOP_API_BASE).replace(/\/+$/, '')
}

function whopHeaders(apiKey: string) {
  return {
    authorization: `Bearer ${apiKey}`,
    'Api-Version-Date': WHOP_API_VERSION,
  }
}

function whopError(answer: unknown) {
  return textField(answer, 'error', 'message') ?? textField(answer, 'message')
}

export async function createWhopGiftCheckout(
  request: WhopGiftRequest,
): Promise<string> {
  const config = whopGiftConfig()
  if (!config) throw new ConvexError('Whop gifts are not open yet')
  const response = await fetch(`${whopBase()}/checkout_configurations`, {
    method: 'POST',
    headers: {
      ...whopHeaders(config.apiKey),
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      account_id: config.accountId,
      redirect_url: `${RETURN_URL}?reference=${encodeURIComponent(request.reference)}`,
      metadata: {
        kind: 'gift',
        reference: request.reference,
        creatorId: request.creatorId,
      },
      variant: {
        product_id: config.productId,
        billing_type: 'one_time',
        initial_price: usdPrice(request.cents),
        currency: 'usd',
        title: `Gift to ${request.creatorName}`.slice(0, 80),
        visibility: 'hidden',
      },
    }),
  })
  const answer: unknown = await response.json().catch(() => null)
  const url =
    textField(answer, 'purchase_url') ??
    textField(answer, 'data', 'purchase_url')
  if (!response.ok || !url || !/^https:\/\//.test(url)) {
    console.error('whop checkout', response.status, whopError(answer))
    throw new ConvexError('Whop did not open. Try again.')
  }
  return url
}

export async function getWhopPayment(id: string) {
  const config = whopGiftConfig()
  if (!config) throw new ConvexError('Whop gifts are not open yet')
  if (!/^pay_[A-Za-z0-9_-]+$/.test(id)) return null
  const response = await fetch(
    `${whopBase()}/payments/${encodeURIComponent(id)}`,
    { headers: whopHeaders(config.apiKey) },
  )
  const answer: unknown = await response.json().catch(() => null)
  if (response.status === 404) return null
  if (!response.ok) {
    console.error('whop payment', response.status, whopError(answer))
    throw new ConvexError('Whop did not answer. Try again.')
  }
  return answer
}

export async function listRecentWhopGiftPayments(since: number) {
  const config = whopGiftConfig()
  if (!config) throw new ConvexError('Whop gifts are not open yet')
  const query = new URLSearchParams({
    account_id: config.accountId,
    product_id: config.productId,
    status: 'paid',
    created_after: new Date(since).toISOString(),
    first: '100',
  })
  const response = await fetch(`${whopBase()}/payments?${query.toString()}`, {
    headers: whopHeaders(config.apiKey),
  })
  const answer: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    console.error('whop payments', response.status, whopError(answer))
    throw new ConvexError('Whop did not answer. Try again.')
  }
  const rows = field(answer, 'data')
  return Array.isArray(rows) ? rows : []
}
