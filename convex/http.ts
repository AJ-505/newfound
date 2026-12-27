import { httpRouter } from 'convex/server'
import { internal } from './_generated/api'
import { httpAction } from './_generated/server'
import type { ActionCtx } from './_generated/server'
import { parseKobo } from './money'
import { normalizeWhopEvent, verifyWhopSignature } from './whop'
import {
  field,
  readCharge,
  readMode,
  signedByPaystack,
  textField,
} from './paystack'

const ENDINGS = {
  'invoice.payment_failed': 'failing',
  'subscription.not_renew': 'stopping',
  'subscription.disable': 'ended',
} as const

const endingOf = (event: string) =>
  Object.hasOwn(ENDINGS, event) ? ENDINGS[event as keyof typeof ENDINGS] : null

async function applyEvent(ctx: ActionCtx, event: string, data: unknown) {
  const customer = textField(data, 'customer', 'customer_code')
  const subscription =
    textField(data, 'subscription_code') ??
    textField(data, 'subscription', 'subscription_code')

  if (event === 'charge.success') {
    const charge = readCharge(data)
    if (charge) await ctx.runMutation(internal.payments.settle, charge)
    return
  }
  if (event === 'refund.processed') {
    const reference =
      textField(data, 'transaction_reference') ??
      textField(data, 'transaction', 'reference')
    const amount = parseKobo(field(data, 'amount'))
    if (reference && amount !== null) {
      await ctx.runMutation(internal.payments.recordRefund, {
        reference,
        amount,
      })
    }
    return
  }
  if (!customer || !subscription) return
  if (event === 'subscription.create') {
    await ctx.runMutation(internal.membership.linkSubscription, {
      customer,
      subscription,
      mode: readMode(data),
    })
    return
  }
  const status = endingOf(event)
  if (status) {
    await ctx.runMutation(internal.membership.changeStatus, {
      customer,
      subscription,
      status,
    })
  }
}

const http = httpRouter()

http.route({
  path: '/paystack',
  method: 'POST',
  handler: httpAction(async (ctx, request) => {
    const body = await request.text()
    const signature = request.headers.get('x-paystack-signature')
    if (!(await signedByPaystack(body, signature))) {
      return new Response('Not signed by Paystack', { status: 401 })
    }
    const message: unknown = JSON.parse(body)
    const event = textField(message, 'event')
    if (event) await applyEvent(ctx, event, field(message, 'data'))
    return new Response('ok')
  }),
})

http.route({
  path: '/whop',
  method: 'POST',
  handler: httpAction(async (ctx, request) => {
    const raw = await request.text()
    const secret = process.env.WHOP_WEBHOOK_SECRET ?? ''
    const signed = await verifyWhopSignature(
      raw,
      {
        id: request.headers.get('webhook-id'),
        timestamp: request.headers.get('webhook-timestamp'),
        signature: request.headers.get('webhook-signature'),
      },
      secret,
    )
    if (!signed) return new Response('Not signed by Whop', { status: 401 })
    let payload: unknown
    try {
      payload = JSON.parse(raw)
    } catch {
      return new Response('Bad body', { status: 400 })
    }
    const event = normalizeWhopEvent(payload)
    if (!event) return new Response('ok')
    if (event.giftReference) {
      await ctx.runMutation(internal.whop.applyGiftEvent, event)
      return new Response('ok')
    }
    const plan = process.env.WHOP_FOUNDING_PLAN_ID ?? ''
    if (plan && event.planId !== plan) return new Response('ok')
    await ctx.runMutation(internal.whop.applyEvent, event)
    return new Response('ok')
  }),
})

export default http
