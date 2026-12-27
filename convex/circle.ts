import { ConvexError, v } from 'convex/values'
import { paginationOptsValidator } from 'convex/server'
import { internalMutation, mutation, query } from './_generated/server'
import type { MutationCtx, QueryCtx } from './_generated/server'
import type { Doc } from './_generated/dataModel'
import { currentUserId, requireText, requireUserId } from './lib'
import { presentWork } from './media'
import { parseNaira, showNaira } from './money'
import { paymentMode, requirePaymentMode } from './paystack'
import type { Charge } from './paystack'
import { premiumTerm } from './schema'

const MAX_PITCH = 200
const MAX_POST = 1200
const MAX_POSTS = 100
const FOUNDING_LIMIT = 50
const MIN_MONTHLY = 100_000n
const MAX_MONTHLY = 10_000_000n
const DAY = 24 * 60 * 60 * 1000
const MONTH_MS = 30 * DAY
const YEAR_MS = 366 * DAY
const YEARLY_MONTHS = 10n

const creatorOf = (ctx: QueryCtx | MutationCtx, userId: string) =>
  ctx.db
    .query('creators')
    .withIndex('by_owner', (q) => q.eq('ownerId', userId))
    .unique()

const circleOf = (ctx: QueryCtx | MutationCtx, creatorId: string) =>
  ctx.db
    .query('circles')
    .withIndex('by_creator', (q) => q.eq('creatorId', creatorId))
    .unique()

const membersOf = (ctx: QueryCtx | MutationCtx, creatorId: string) =>
  ctx.db
    .query('circleMembers')
    .withIndex('by_creator', (q) => q.eq('creatorId', creatorId))
    .take(500)

const emptyPage = { page: [], isDone: true, continueCursor: '' }

export const mine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx)
    if (!userId) return null
    const creator = await creatorOf(ctx, userId)
    if (!creator) return null
    const circle = await circleOf(ctx, creator.id)
    if (!circle) return null
    const members = await membersOf(ctx, creator.id)
    return {
      pitch: circle.pitch,
      monthly: showNaira(circle.monthlyAmount),
      monthlyRaw: showNaira(circle.monthlyAmount).slice(1),
      yearly: showNaira(circle.monthlyAmount * YEARLY_MONTHS),
      memberCount: members.length,
      foundingCount: circle.foundingCount,
      foundingLimit: circle.foundingLimit,
    }
  },
})

export const save = mutation({
  args: { pitch: v.string(), monthly: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    const creator = await creatorOf(ctx, userId)
    if (!creator) throw new ConvexError('Create your page first')
    const pitch = requireText(args.pitch, 'pitch', MAX_PITCH)
    const monthlyAmount = parseNaira(args.monthly)
    if (
      monthlyAmount === null ||
      monthlyAmount % 100n !== 0n ||
      monthlyAmount < MIN_MONTHLY ||
      monthlyAmount > MAX_MONTHLY
    ) {
      throw new ConvexError(
        `Set a whole naira amount from ${showNaira(MIN_MONTHLY)} to ${showNaira(MAX_MONTHLY)} a month`,
      )
    }
    const existing = await circleOf(ctx, creator.id)
    const now = Date.now()
    if (existing) {
      await ctx.db.patch(existing._id, { pitch, monthlyAmount, updatedAt: now })
    } else {
      await ctx.db.insert('circles', {
        creatorId: creator.id,
        pitch,
        monthlyAmount,
        foundingLimit: FOUNDING_LIMIT,
        foundingCount: 0,
        createdAt: now,
        updatedAt: now,
      })
    }
    return { saved: true }
  },
})

export const addPost = mutation({
  args: { body: v.string(), workId: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    const creator = await creatorOf(ctx, userId)
    if (!creator) throw new ConvexError('Create your page first')
    const circle = await circleOf(ctx, creator.id)
    if (!circle) throw new ConvexError('Save your circle first')
    const body = requireText(args.body, 'post', MAX_POST)
    const count = await ctx.db
      .query('posts')
      .withIndex('by_creator_created', (q) => q.eq('creatorId', creator.id))
      .take(MAX_POSTS + 1)
    if (count.length >= MAX_POSTS) {
      throw new ConvexError(`A circle can hold ${MAX_POSTS} posts`)
    }
    let work: Doc<'works'> | null = null
    if (args.workId) {
      work = await ctx.db
        .query('works')
        .withIndex('by_app_id', (q) => q.eq('id', args.workId ?? ''))
        .unique()
      if (
        !work ||
        work.creatorId !== creator.id ||
        work.hiddenAt !== undefined
      ) {
        throw new ConvexError('Choose one of your works')
      }
    }
    const id = crypto.randomUUID()
    await ctx.db.insert('posts', {
      id,
      creatorId: creator.id,
      kind: work ? work.kind : 'text',
      body,
      workId: work?.id,
      createdAt: Date.now(),
    })
    return { id }
  },
})

export const removePost = mutation({
  args: { postId: v.string() },
  handler: async (ctx, { postId }) => {
    const userId = await requireUserId(ctx)
    const creator = await creatorOf(ctx, userId)
    const post = await ctx.db
      .query('posts')
      .withIndex('by_app_id', (q) => q.eq('id', postId))
      .unique()
    if (!post || !creator || post.creatorId !== creator.id) {
      throw new ConvexError('You can only remove your own posts')
    }
    await ctx.db.delete(post._id)
    return { removed: true }
  },
})

async function stateOf(ctx: QueryCtx, creatorId: string) {
  const creator = await ctx.db
    .query('creators')
    .withIndex('by_app_id', (q) => q.eq('id', creatorId))
    .unique()
  if (!creator || creator.hiddenAt !== undefined) {
    throw new ConvexError('This creator page is not open')
  }
  const viewer = await currentUserId(ctx)
  const owner = viewer !== null && viewer === creator.ownerId
  const circle = await circleOf(ctx, creatorId)
  const mode = paymentMode()
  const rows = viewer
    ? await ctx.db
        .query('circleMembers')
        .withIndex('by_user_creator', (q) =>
          q.eq('userId', viewer).eq('creatorId', creatorId),
        )
        .collect()
    : []
  const member = rows.find((row) => row.mode === mode) ?? null
  const active = member !== null && member.paidUntil > Date.now()
  return {
    circle,
    owner,
    member: active ? member : null,
    canView: owner || active,
  }
}

export const overview = query({
  args: { creatorId: v.string() },
  handler: async (ctx, { creatorId }) => {
    const state = await stateOf(ctx, creatorId)
    if (!state.circle) {
      return {
        circle: null,
        owner: state.owner,
        canView: state.canView,
        membership: null,
        memberCount: 0,
        foundingLimit: 0,
      }
    }
    const members = await membersOf(ctx, creatorId)
    return {
      circle: {
        pitch: state.circle.pitch,
        monthly: showNaira(state.circle.monthlyAmount),
        yearly: showNaira(state.circle.monthlyAmount * YEARLY_MONTHS),
      },
      owner: state.owner,
      canView: state.canView,
      membership: state.member
        ? {
            plan: state.member.plan,
            paidUntil: state.member.paidUntil,
            foundingNo: state.member.foundingNo ?? null,
          }
        : null,
      memberCount: members.length,
      foundingLimit: state.circle.foundingLimit,
    }
  },
})

export const posts = query({
  args: { creatorId: v.string(), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { creatorId, paginationOpts }) => {
    const state = await stateOf(ctx, creatorId)
    if (!state.circle) return emptyPage
    const result = await ctx.db
      .query('posts')
      .withIndex('by_creator_created', (q) => q.eq('creatorId', creatorId))
      .order('desc')
      .paginate(paginationOpts)
    const visible = result.page.filter((post) => post.hiddenAt === undefined)
    const items = await Promise.all(
      visible.map(async (post) => {
        if (!state.canView) {
          return {
            id: post.id,
            kind: post.kind,
            createdAt: post.createdAt,
            locked: true as const,
          }
        }
        const work = post.workId
          ? await ctx.db
              .query('works')
              .withIndex('by_app_id', (q) => q.eq('id', post.workId ?? ''))
              .unique()
          : null
        const presented =
          work && work.hiddenAt === undefined
            ? await presentWork(ctx, work)
            : null
        return {
          id: post.id,
          kind: post.kind,
          createdAt: post.createdAt,
          locked: false as const,
          body: post.body,
          work: presented,
        }
      }),
    )
    return { ...result, page: items }
  },
})

export const openCircle = internalMutation({
  args: {
    userId: v.string(),
    creatorId: v.string(),
    plan: premiumTerm,
  },
  handler: async (ctx, { userId, creatorId, plan }) => {
    const mode = requirePaymentMode()
    const creator = await ctx.db
      .query('creators')
      .withIndex('by_app_id', (q) => q.eq('id', creatorId))
      .unique()
    if (!creator || creator.hiddenAt !== undefined) {
      throw new ConvexError('This creator page is not open')
    }
    if (creator.ownerId === userId) {
      throw new ConvexError('You cannot join your own circle')
    }
    const circle = await circleOf(ctx, creatorId)
    if (!circle) throw new ConvexError('This creator has no circle yet')
    const amount =
      plan === 'yearly'
        ? circle.monthlyAmount * YEARLY_MONTHS
        : circle.monthlyAmount
    const reference = `circle-${crypto.randomUUID()}`
    await ctx.db.insert('payments', {
      reference,
      kind: 'circle',
      term: plan,
      status: 'started',
      mode,
      userId,
      creatorId,
      amount,
      createdAt: Date.now(),
    })
    return { reference, amount }
  },
})

export async function extendCircleMembership(
  ctx: MutationCtx,
  payment: Doc<'payments'>,
  charge: Charge,
) {
  if (!payment.creatorId || !payment.userId || !payment.term) return
  const rows = await ctx.db
    .query('circleMembers')
    .withIndex('by_user_creator', (q) =>
      q
        .eq('userId', payment.userId ?? '')
        .eq('creatorId', payment.creatorId ?? ''),
    )
    .collect()
  const existing = rows.find((row) => row.mode === charge.mode) ?? null
  const circle = await circleOf(ctx, payment.creatorId)
  const length = payment.term === 'yearly' ? YEAR_MS : MONTH_MS
  const from = existing
    ? Math.max(existing.paidUntil, charge.paidAt)
    : charge.paidAt
  const paidUntil = from + length
  const now = Date.now()
  let foundingNo = existing?.foundingNo
  if (
    foundingNo === undefined &&
    circle &&
    circle.foundingCount < circle.foundingLimit
  ) {
    foundingNo = circle.foundingCount + 1
    await ctx.db.patch(circle._id, { foundingCount: foundingNo })
  }
  if (existing) {
    await ctx.db.patch(existing._id, {
      plan: payment.term,
      paidUntil,
      foundingNo,
      updatedAt: now,
    })
    return
  }
  await ctx.db.insert('circleMembers', {
    userId: payment.userId,
    creatorId: payment.creatorId,
    plan: payment.term,
    mode: charge.mode,
    paidUntil,
    foundingNo,
    createdAt: now,
    updatedAt: now,
  })
}
