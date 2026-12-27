import { ConvexError, v } from 'convex/values'
import { internal } from './_generated/api'
import { action, internalMutation, internalQuery } from './_generated/server'
import {
  CONTEXT_API,
  ContextDevError,
  FILL_DAILY_LIMIT,
  FILL_RESERVE,
  FILL_TIMEOUT_MS,
  PENDING_STALE_MS,
  errorOf,
  fillRequestBody,
  readFillResponse,
} from './contextDev'
import type { ContextErrorKind } from './contextDev'
import { cleanLink, EMPTY_FIELDS, fillFields } from './links'
import type { FillFields } from './links'
import { requireUserId } from './lib'
import { CONTEXT_CREDITS_CAP } from './limits'

const DAY = 24 * 60 * 60 * 1000

export const reserveCredits = internalMutation({
  args: { credits: v.number() },
  handler: async (ctx, args) => {
    const row = await ctx.db.query('contextBudget').first()
    const spent = row?.spent ?? 0
    const reserved = row?.reserved ?? 0
    if (spent + reserved + args.credits > CONTEXT_CREDITS_CAP) {
      throw new ConvexError(
        'The Context.dev credit is used up. Try again later.',
      )
    }
    if (row) {
      await ctx.db.patch(row._id, {
        reserved: reserved + args.credits,
        updatedAt: Date.now(),
      })
    } else {
      await ctx.db.insert('contextBudget', {
        spent: 0,
        reserved: args.credits,
        updatedAt: Date.now(),
      })
    }
  },
})

export const settleCredits = internalMutation({
  args: { reserved: v.number(), used: v.number() },
  handler: async (ctx, args) => {
    const row = await ctx.db.query('contextBudget').first()
    const used = Math.max(0, Math.floor(args.used))
    const reserved = Math.max(0, (row?.reserved ?? 0) - args.reserved)
    const spent = (row?.spent ?? 0) + used
    if (row)
      await ctx.db.patch(row._id, { spent, reserved, updatedAt: Date.now() })
    else {
      await ctx.db.insert('contextBudget', {
        spent,
        reserved,
        updatedAt: Date.now(),
      })
    }
  },
})

export const claimFill = internalMutation({
  args: {
    key: v.string(),
    url: v.string(),
    userId: v.string(),
    now: v.number(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query('linkFills')
      .withIndex('by_key', (q) => q.eq('key', args.key))
      .unique()
    if (existing?.status === 'ready') {
      return {
        kind: 'hit' as const,
        fields: existing.fields ?? EMPTY_FIELDS,
      }
    }
    if (
      existing?.status === 'pending' &&
      args.now - existing.claimedAt < PENDING_STALE_MS
    ) {
      return { kind: 'busy' as const }
    }
    const rows = await ctx.db
      .query('linkFills')
      .withIndex('by_user', (q) => q.eq('userId', args.userId))
      .collect()
    const recent = rows.filter((row) => row.createdAt > args.now - DAY)
    if (recent.length >= FILL_DAILY_LIMIT) {
      return { kind: 'limit' as const }
    }
    if (existing) {
      await ctx.db.patch(existing._id, {
        claimedAt: args.now,
        userId: args.userId,
      })
      return { kind: 'claimed' as const }
    }
    await ctx.db.insert('linkFills', {
      key: args.key,
      url: args.url,
      userId: args.userId,
      status: 'pending',
      credits: 0,
      createdAt: args.now,
      claimedAt: args.now,
    })
    return { kind: 'claimed' as const }
  },
})

export const finishFill = internalMutation({
  args: {
    key: v.string(),
    fields: fillFields,
    credits: v.number(),
    now: v.number(),
  },
  handler: async (ctx, args) => {
    const row = await ctx.db
      .query('linkFills')
      .withIndex('by_key', (q) => q.eq('key', args.key))
      .unique()
    if (!row) return
    await ctx.db.patch(row._id, {
      status: 'ready',
      fields: args.fields,
      credits: args.credits,
      fetchedAt: args.now,
    })
  },
})

export const dropFill = internalMutation({
  args: { key: v.string() },
  handler: async (ctx, args) => {
    const row = await ctx.db
      .query('linkFills')
      .withIndex('by_key', (q) => q.eq('key', args.key))
      .unique()
    if (row?.status === 'pending') await ctx.db.delete(row._id)
  },
})

export const budgetState = internalQuery({
  args: {},
  handler: async (ctx) => (await ctx.db.query('contextBudget').first()) ?? null,
})

function messageOf(kind: ContextErrorKind) {
  if (kind === 'auth')
    return 'Link fill is not open yet. Fill the form by hand.'
  if (kind === 'usage')
    return 'The Context.dev credit is used up. Try again later.'
  if (kind === 'rate_limit')
    return 'Context.dev is busy. Try again in a minute.'
  if (kind === 'timeout') {
    return 'That link took too long. Try again or fill the form by hand.'
  }
  if (kind === 'bad') {
    return 'Context.dev could not read that link. Check it and try again.'
  }
  return 'Context.dev did not answer. Try again in a moment.'
}

const jsonOf = (value: unknown) =>
  typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : {}

function usedOnError(status: number, header: string | null, body: unknown) {
  const meta = jsonOf(jsonOf(body).key_metadata)
  const consumed = meta.credits_consumed
  if (typeof consumed === 'number' && consumed >= 0) return consumed
  const fromHeader = Number.parseInt(header ?? '', 10)
  if (Number.isFinite(fromHeader) && fromHeader > 0) return fromHeader
  void status
  return 0
}

export const fillFromLink = action({
  args: { url: v.string() },
  handler: async (
    ctx,
    args,
  ): Promise<{ fields: FillFields; cached: boolean }> => {
    const userId = await requireUserId(ctx)
    const apiKey = process.env.CONTEXT_DEV_API_KEY ?? ''
    if (!apiKey) {
      throw new ConvexError('Link fill is not open yet. Fill the form by hand.')
    }
    const cleaned = cleanLink(args.url)
    if (!cleaned) {
      throw new ConvexError(
        'Paste a full public link, such as https://instagram.com/yourname',
      )
    }
    const claim = await ctx.runMutation(internal.context.claimFill, {
      key: cleaned,
      url: cleaned,
      userId,
      now: Date.now(),
    })
    if (claim.kind === 'hit') return { fields: claim.fields, cached: true }
    if (claim.kind === 'busy') {
      throw new ConvexError(
        'This link is already being checked. Try again in a moment.',
      )
    }
    if (claim.kind === 'limit') {
      throw new ConvexError('You checked 20 links today. Try again tomorrow.')
    }
    try {
      await ctx.runMutation(internal.context.reserveCredits, {
        credits: FILL_RESERVE,
      })
    } catch (caught) {
      await ctx.runMutation(internal.context.dropFill, { key: cleaned })
      throw caught
    }
    let response: Response
    try {
      response = await fetch(`${CONTEXT_API}/web/scrape`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${apiKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify(fillRequestBody(cleaned)),
        signal:
          'timeout' in AbortSignal
            ? AbortSignal.timeout(FILL_TIMEOUT_MS)
            : undefined,
      })
    } catch {
      await ctx.runMutation(internal.context.settleCredits, {
        reserved: FILL_RESERVE,
        used: 0,
      })
      await ctx.runMutation(internal.context.dropFill, { key: cleaned })
      throw new ConvexError(
        'Context.dev did not answer. Try again in a moment.',
      )
    }
    const creditsHeader = response.headers.get('x-credits-used')
    const retryAfter = response.headers.get('retry-after')
    const body: unknown = await response.json().catch(() => null)
    if (!response.ok) {
      const failure =
        errorOf(response.status, body, retryAfter) ??
        new ContextDevError('server')
      const used = usedOnError(response.status, creditsHeader, body)
      console.error('context.dev fill failed', response.status, failure.kind)
      await ctx.runMutation(internal.context.settleCredits, {
        reserved: FILL_RESERVE,
        used,
      })
      await ctx.runMutation(internal.context.dropFill, { key: cleaned })
      throw new ConvexError(messageOf(failure.kind))
    }
    const result = readFillResponse(creditsHeader, body, cleaned)
    await ctx.runMutation(internal.context.settleCredits, {
      reserved: FILL_RESERVE,
      used: result.credits,
    })
    await ctx.runMutation(internal.context.finishFill, {
      key: cleaned,
      fields: result.fields,
      credits: result.credits,
      now: Date.now(),
    })
    return { fields: result.fields, cached: false }
  },
})
