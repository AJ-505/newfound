import { ConvexError, v } from 'convex/values'
import { internal } from './_generated/api'
import {
  action,
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
  query,
} from './_generated/server'
import type { MutationCtx, QueryCtx } from './_generated/server'
import { currentUserId, requireUserId } from './lib'
import { callPaystack, paymentMode, textField } from './paystack'
import type { Charge } from './paystack'
import { paymentMode as modeField } from './schema'

const DAY = 24 * 60 * 60 * 1000
const PAID_TIME = 33 * DAY
export const PREMIUM_YEAR_TIME = 365 * DAY

const interestOf = (ctx: QueryCtx | MutationCtx, userId: string) =>
  ctx.db
    .query('membershipInterest')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .unique()

const byCustomer = (ctx: QueryCtx | MutationCtx, customer: string) =>
  ctx.db
    .query('memberships')
    .withIndex('by_customer', (q) => q.eq('customer', customer))
    .unique()

async function latestMembership(ctx: QueryCtx | MutationCtx, userId: string) {
  const mode = paymentMode()
  const rows = await ctx.db
    .query('memberships')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .collect()
  return rows.find((row) => row.mode === mode) ?? null
}

export const renewalOwner = byCustomer

export async function extendMembership(
  ctx: MutationCtx,
  userId: string | undefined,
  charge: Pick<Charge, 'customer' | 'paidAt' | 'mode'>,
  time = PAID_TIME,
) {
  const existing = await byCustomer(ctx, charge.customer)
  const from = existing
    ? Math.max(existing.paidUntil, charge.paidAt)
    : charge.paidAt
  const paid = {
    userId: userId ?? existing?.userId,
    status: 'active' as const,
    paidUntil: from + time,
  }
  if (existing) {
    const rejoined = existing.status === 'ended'
    await ctx.db.patch(existing._id, {
      ...paid,
      subscription: rejoined ? undefined : existing.subscription,
    })
  } else {
    await ctx.db.insert('memberships', {
      ...paid,
      customer: charge.customer,
      mode: charge.mode,
    })
  }
}

export const linkSubscription = internalMutation({
  args: { customer: v.string(), subscription: v.string(), mode: modeField },
  handler: async (ctx, { customer, subscription, mode }) => {
    const existing = await byCustomer(ctx, customer)
    if (existing) await ctx.db.patch(existing._id, { subscription })
    else {
      await ctx.db.insert('memberships', {
        customer,
        subscription,
        mode,
        status: 'active',
        paidUntil: 0,
      })
    }
  },
})

export const changeStatus = internalMutation({
  args: {
    customer: v.string(),
    subscription: v.string(),
    status: v.union(
      v.literal('failing'),
      v.literal('stopping'),
      v.literal('ended'),
    ),
  },
  handler: async (ctx, { customer, subscription, status }) => {
    const existing = await byCustomer(ctx, customer)
    if (existing?.subscription !== subscription) return
    await ctx.db.patch(existing._id, { status })
  },
})

export const mine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx)
    const membership = userId ? await latestMembership(ctx, userId) : null
    if (!membership || membership.status === 'ended') return null
    return { status: membership.status }
  },
})

export const premium = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx)
    const membership = userId ? await latestMembership(ctx, userId) : null
    if (!membership || membership.status === 'ended') return false
    return membership.paidUntil > Date.now()
  },
})

export const subscriptionOf = internalQuery({
  args: { userId: v.string() },
  handler: async (
    ctx,
    { userId },
  ): Promise<{ customer: string; subscription: string | null } | null> => {
    const membership = await latestMembership(ctx, userId)
    if (!membership || membership.status === 'ended') return null
    return {
      customer: membership.customer,
      subscription: membership.subscription ?? null,
    }
  },
})

async function stopAtPaystack(subscription: string) {
  const data = await callPaystack(`/subscription/${subscription}`)
  const status = textField(data, 'status')
  if (status !== 'active' && status !== 'attention') return
  await callPaystack('/subscription/disable', {
    code: subscription,
    token: textField(data, 'email_token'),
  })
}

export const stopSubscription = internalAction({
  args: { subscription: v.string() },
  handler: async (_ctx, { subscription }) => stopAtPaystack(subscription),
})

export const stop = action({
  args: {},
  handler: async (ctx): Promise<void> => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) throw new ConvexError('Sign in required')
    const running = await ctx.runQuery(internal.membership.subscriptionOf, {
      userId: identity.subject,
    })
    if (!running) return
    if (!running.subscription) {
      throw new ConvexError(
        'Paystack is still making your membership. Try again in a minute.',
      )
    }
    await stopAtPaystack(running.subscription)
    await ctx.runMutation(internal.membership.changeStatus, {
      customer: running.customer,
      subscription: running.subscription,
      status: 'stopping',
    })
  },
})

export const wanted = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx)
    return userId !== null && (await interestOf(ctx, userId)) !== null
  },
})

export const toggleWanted = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx)
    const existing = await interestOf(ctx, userId)
    if (existing) await ctx.db.delete(existing._id)
    else {
      await ctx.db.insert('membershipInterest', {
        userId,
        createdAt: Date.now(),
      })
    }
    return { wanted: !existing }
  },
})

export const countWanted = internalQuery({
  args: {},
  handler: async (ctx) =>
    (await ctx.db.query('membershipInterest').collect()).length,
})
