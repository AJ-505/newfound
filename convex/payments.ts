import { ConvexError, v } from 'convex/values'
import type { Infer } from 'convex/values'
import { internal } from './_generated/api'
import {
  action,
  internalAction,
  internalMutation,
  internalQuery,
  query,
} from './_generated/server'
import type { ActionCtx, MutationCtx, QueryCtx } from './_generated/server'
import type { Doc } from './_generated/dataModel'
import { currentUserId, optionalText, requireText } from './lib'
import { cleanPublicName, cleanReferrer } from './giftRules'
import { LIMITS, MAX_STARTED_PAYMENTS } from './limits'
import { presentWork } from './media'
import { extendMembership, PREMIUM_YEAR_TIME, renewalOwner } from './membership'
import {
  koboFromUsdCents,
  LARGEST_GIFT,
  legacyGiftShares,
  paystackGiftCharge,
  PREMIUM_MONTHLY,
  PREMIUM_YEARLY,
  refundedGiftShares,
  SMALLEST_GIFT,
  parseNaira,
  parseUsdCents,
  settledGiftShares,
  showNaira,
  showUsd,
  WHOP_GIFT_MAX_CENTS,
  WHOP_GIFT_MIN_CENTS,
  whopGiftCharge,
} from './money'
import {
  callPaystack,
  paymentMode,
  readCharge,
  requirePaymentMode,
  textField,
} from './paystack'
import {
  checkoutUrl,
  createWhopGiftCheckout,
  getWhopPayment,
  giftLedgerMode,
  listRecentWhopGiftPayments,
} from './provider'
import { normalizeWhopPayment, whopGiftConfig, whopGiftSetup } from './whop'
import { extendCircleMembership } from './circle'
import { giftKind, paymentMode as modeField, premiumTerm } from './schema'
import type { paymentStatus } from './schema'

type PaymentStatus = Infer<typeof paymentStatus>
type Checkout = { url: string }

const HOUR = 60 * 60 * 1000

const paymentOf = (ctx: QueryCtx | MutationCtx, reference: string) =>
  ctx.db
    .query('payments')
    .withIndex('by_reference', (q) => q.eq('reference', reference))
    .unique()

export const openMode = query({ args: {}, handler: () => paymentMode() })

export const giftOptions = query({
  args: {},
  handler: () => {
    const config = whopGiftConfig()
    return {
      paystack: paymentMode(),
      whop: config
        ? {
            mode: config.mode,
            minCents: WHOP_GIFT_MIN_CENTS.toString(),
            maxCents: WHOP_GIFT_MAX_CENTS.toString(),
          }
        : null,
      whopSetup: whopGiftSetup(),
    }
  },
})

async function refuseManyStarts(ctx: MutationCtx, userId: string) {
  const latest = await ctx.db
    .query('payments')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .order('desc')
    .take(MAX_STARTED_PAYMENTS)
  const recent = latest.filter(
    (payment) =>
      payment.status === 'started' && payment.createdAt > Date.now() - HOUR,
  )
  if (recent.length === MAX_STARTED_PAYMENTS) {
    throw new ConvexError('You started many payments. Try again in an hour.')
  }
}

function giftAmount(text: string) {
  const amount = parseNaira(text)
  if (amount === null) throw new ConvexError('Write the amount as a number')
  if (amount < SMALLEST_GIFT || amount > LARGEST_GIFT) {
    throw new ConvexError(
      `Give between ${showNaira(SMALLEST_GIFT)} and ${showNaira(LARGEST_GIFT)}`,
    )
  }
  return amount
}

async function visibleCreator(ctx: QueryCtx | MutationCtx, id: string) {
  const creator = await ctx.db
    .query('creators')
    .withIndex('by_app_id', (q) => q.eq('id', id))
    .unique()
  return creator && creator.hiddenAt === undefined ? creator : null
}

async function visibleWork(ctx: QueryCtx | MutationCtx, id: string) {
  const work = await ctx.db
    .query('works')
    .withIndex('by_app_id', (q) => q.eq('id', id))
    .unique()
  return work && work.hiddenAt === undefined ? work : null
}

type GiftInput = {
  userId: string
  creatorId: string
  kind: 'tip' | 'personal'
  workId?: string
  forName?: string
  greeting?: string
  publicName?: string
  referrer?: string
}

type GiftDetails = {
  creator: Doc<'creators'>
  publicName: string | undefined
  referrer: string | undefined
  workId: string | null
  forName: string | undefined
  greeting: string | undefined
}

async function giftDetails(
  ctx: MutationCtx,
  gift: GiftInput,
): Promise<GiftDetails> {
  const creator = await visibleCreator(ctx, gift.creatorId)
  if (!creator) throw new ConvexError('This creator page is not open')
  if (creator.ownerId === gift.userId) {
    throw new ConvexError('You cannot give a gift to yourself')
  }
  await refuseManyStarts(ctx, gift.userId)
  let publicName: string | undefined
  if (gift.publicName !== undefined && gift.publicName.trim()) {
    const clean = cleanPublicName(gift.publicName)
    if (!clean) {
      throw new ConvexError('Write a name of 2 to 24 letters for the wall')
    }
    publicName = clean
  }
  const referrer = cleanReferrer(gift.referrer)
  if (gift.kind === 'tip') {
    return {
      creator,
      publicName,
      referrer,
      workId: null,
      forName: undefined,
      greeting: undefined,
    }
  }
  const work = await visibleWork(ctx, gift.workId ?? '')
  if (!work || work.creatorId !== creator.id) {
    throw new ConvexError('Choose a work for the gift')
  }
  return {
    creator,
    publicName,
    referrer,
    workId: work.id,
    forName: requireText(gift.forName ?? '', 'name', LIMITS.forName),
    greeting: optionalText(gift.greeting, LIMITS.greeting),
  }
}

function giftWorkFields(details: GiftDetails) {
  if (!details.workId) return {}
  return {
    workId: details.workId,
    forName: details.forName,
    greeting: details.greeting,
    giftCode: crypto.randomUUID(),
  }
}

export const openGift = internalMutation({
  args: {
    userId: v.string(),
    creatorId: v.string(),
    kind: giftKind,
    amount: v.string(),
    workId: v.optional(v.string()),
    forName: v.optional(v.string()),
    greeting: v.optional(v.string()),
    publicName: v.optional(v.string()),
    referrer: v.optional(v.string()),
  },
  handler: async (ctx, gift) => {
    const mode = requirePaymentMode()
    const amount = giftAmount(gift.amount)
    const { charge } = paystackGiftCharge(amount)
    const details = await giftDetails(ctx, gift)
    const reference = `gift-${crypto.randomUUID()}`
    await ctx.db.insert('payments', {
      reference,
      kind: gift.kind,
      status: 'started',
      mode,
      userId: gift.userId,
      creatorId: details.creator.id,
      amount,
      chargeAmount: charge,
      publicName: details.publicName,
      ...(details.referrer ? { referrer: details.referrer } : {}),
      ...giftWorkFields(details),
      createdAt: Date.now(),
    })
    return { reference, amount: charge }
  },
})

export const openWhopGift = internalMutation({
  args: {
    userId: v.string(),
    creatorId: v.string(),
    kind: giftKind,
    amount: v.string(),
    workId: v.optional(v.string()),
    forName: v.optional(v.string()),
    greeting: v.optional(v.string()),
    publicName: v.optional(v.string()),
    referrer: v.optional(v.string()),
  },
  handler: async (ctx, gift) => {
    const config = whopGiftConfig()
    if (!config) throw new ConvexError('Whop gifts are not open yet')
    const cents = parseUsdCents(gift.amount)
    if (cents === null) throw new ConvexError('Write the amount as a number')
    if (cents < WHOP_GIFT_MIN_CENTS) {
      throw new ConvexError(`Give at least ${showUsd(WHOP_GIFT_MIN_CENTS)}`)
    }
    if (cents > WHOP_GIFT_MAX_CENTS) {
      throw new ConvexError(`Give at most ${showUsd(WHOP_GIFT_MAX_CENTS)}`)
    }
    const amount = koboFromUsdCents(cents)
    if (amount < SMALLEST_GIFT || amount > LARGEST_GIFT) {
      throw new ConvexError(
        `Give between ${showNaira(SMALLEST_GIFT)} and ${showNaira(LARGEST_GIFT)}`,
      )
    }
    const { chargeCents } = whopGiftCharge(cents)
    const chargeAmount = koboFromUsdCents(chargeCents)
    const details = await giftDetails(ctx, gift)
    const reference = `whopgift-${crypto.randomUUID()}`
    await ctx.db.insert('payments', {
      reference,
      kind: gift.kind,
      status: 'started',
      mode: config.mode,
      provider: 'whop',
      usdCents: cents,
      userId: gift.userId,
      creatorId: details.creator.id,
      amount,
      chargeAmount,
      publicName: details.publicName,
      ...(details.referrer ? { referrer: details.referrer } : {}),
      ...giftWorkFields(details),
      createdAt: Date.now(),
    })
    return {
      reference,
      cents: chargeCents,
      creatorName: details.creator.name,
    }
  },
})

export const openMembership = internalMutation({
  args: { userId: v.string(), term: premiumTerm },
  handler: async (ctx, { userId, term }) => {
    const mode = requirePaymentMode()
    const memberships = await ctx.db
      .query('memberships')
      .withIndex('by_user', (q) => q.eq('userId', userId))
      .collect()
    const running = memberships.some(
      (membership) =>
        membership.mode === mode &&
        membership.status !== 'ended' &&
        membership.paidUntil > Date.now(),
    )
    if (running && term === 'monthly') {
      throw new ConvexError('You already have Premium')
    }
    await refuseManyStarts(ctx, userId)
    const amount = term === 'yearly' ? PREMIUM_YEARLY : PREMIUM_MONTHLY
    const reference = `member-${crypto.randomUUID()}`
    await ctx.db.insert('payments', {
      reference,
      kind: 'membership',
      term,
      status: 'started',
      mode,
      userId,
      amount,
      createdAt: Date.now(),
    })
    return { reference, amount }
  },
})

export const fail = internalMutation({
  args: { reference: v.string() },
  handler: async (ctx, { reference }) => {
    const payment = await paymentOf(ctx, reference)
    if (payment?.status === 'started') {
      await ctx.db.patch(payment._id, { status: 'failed' })
    }
  },
})

async function requirePayer(ctx: ActionCtx) {
  const identity = await ctx.auth.getUserIdentity()
  if (!identity) throw new ConvexError('Sign in required')
  if (!identity.email) {
    throw new ConvexError('Sign out, then sign in again before you pay')
  }
  return { userId: identity.subject, email: identity.email }
}

async function checkout(
  ctx: ActionCtx,
  email: string,
  payment: { reference: string; amount: bigint },
  plan?: string,
): Promise<Checkout> {
  try {
    const url = await checkoutUrl({
      reference: payment.reference,
      amount: payment.amount,
      email,
      plan,
    })
    return { url }
  } catch (caught) {
    await ctx.runMutation(internal.payments.fail, {
      reference: payment.reference,
    })
    throw caught
  }
}

export const startGift = action({
  args: {
    creatorId: v.string(),
    kind: giftKind,
    amount: v.string(),
    workId: v.optional(v.string()),
    forName: v.optional(v.string()),
    greeting: v.optional(v.string()),
    publicName: v.optional(v.string()),
    referrer: v.optional(v.string()),
  },
  handler: async (ctx, gift): Promise<Checkout> => {
    const { userId, email } = await requirePayer(ctx)
    const payment = await ctx.runMutation(internal.payments.openGift, {
      ...gift,
      userId,
    })
    return checkout(ctx, email, payment)
  },
})

export const startWhopGift = action({
  args: {
    creatorId: v.string(),
    kind: giftKind,
    amount: v.string(),
    workId: v.optional(v.string()),
    forName: v.optional(v.string()),
    greeting: v.optional(v.string()),
    publicName: v.optional(v.string()),
    referrer: v.optional(v.string()),
  },
  handler: async (ctx, gift): Promise<Checkout> => {
    const { userId } = await requirePayer(ctx)
    const opened = await ctx.runMutation(internal.payments.openWhopGift, {
      ...gift,
      userId,
    })
    try {
      const url = await createWhopGiftCheckout({
        reference: opened.reference,
        creatorId: gift.creatorId,
        creatorName: opened.creatorName,
        cents: opened.cents,
      })
      return { url }
    } catch (caught) {
      await ctx.runMutation(internal.payments.fail, {
        reference: opened.reference,
      })
      throw caught
    }
  },
})

export const startMembership = action({
  args: { term: premiumTerm },
  handler: async (ctx, { term }): Promise<Checkout> => {
    const { userId, email } = await requirePayer(ctx)
    const plan = process.env.PAYSTACK_PLAN_CODE
    if (term === 'monthly' && !plan) {
      throw new ConvexError('Premium is not open yet')
    }
    const payment = await ctx.runMutation(internal.payments.openMembership, {
      userId,
      term,
    })
    return checkout(ctx, email, payment, term === 'monthly' ? plan : undefined)
  },
})

export const startCircleJoin = action({
  args: { creatorId: v.string(), plan: premiumTerm },
  handler: async (ctx, args): Promise<Checkout> => {
    const { userId, email } = await requirePayer(ctx)
    const payment = await ctx.runMutation(internal.circle.openCircle, {
      userId,
      creatorId: args.creatorId,
      plan: args.plan,
    })
    return checkout(ctx, email, payment)
  },
})

const chargeFields = {
  reference: v.string(),
  amount: v.int64(),
  fee: v.int64(),
  currency: v.string(),
  paidAt: v.number(),
  mode: modeField,
  customer: v.string(),
  plan: v.union(v.string(), v.null()),
}

async function openRenewal(
  ctx: MutationCtx,
  charge: { reference: string; customer: string; plan: string | null },
  chargeMode: Doc<'payments'>['mode'],
) {
  if (!charge.plan || charge.plan !== process.env.PAYSTACK_PLAN_CODE)
    return null
  const owner = await renewalOwner(ctx, charge.customer)
  if (!owner) return null
  const id = await ctx.db.insert('payments', {
    reference: charge.reference,
    kind: 'membership',
    term: 'monthly',
    status: 'started',
    mode: chargeMode,
    userId: owner.userId,
    amount: PREMIUM_MONTHLY,
    createdAt: Date.now(),
  })
  return ctx.db.get(id)
}

export const settle = internalMutation({
  args: chargeFields,
  handler: async (ctx, charge): Promise<PaymentStatus | null> => {
    const payment =
      (await paymentOf(ctx, charge.reference)) ??
      (await openRenewal(ctx, charge, charge.mode))
    if (!payment) return null
    if (payment.status === 'paid' || payment.status === 'refunded') {
      return payment.status
    }
    const expected = payment.chargeAmount ?? payment.amount
    const asAgreed =
      expected === charge.amount &&
      payment.mode === charge.mode &&
      charge.currency === 'NGN'
    if (!asAgreed) {
      console.error('payment does not match', charge.reference)
      return payment.status
    }
    const shares =
      payment.kind === 'tip' || payment.kind === 'personal'
        ? payment.chargeAmount === undefined
          ? legacyGiftShares(payment.amount)
          : settledGiftShares(payment.amount, payment.chargeAmount, charge.fee)
        : null
    await ctx.db.patch(payment._id, {
      status: 'paid',
      fee: charge.fee,
      paidAt: charge.paidAt,
      ...(shares
        ? { commission: shares.commission, creatorShare: shares.creatorShare }
        : {}),
    })
    if (payment.kind === 'membership') {
      await extendMembership(
        ctx,
        payment.userId,
        charge,
        payment.term === 'yearly' ? PREMIUM_YEAR_TIME : undefined,
      )
    }
    if (payment.kind === 'circle') {
      await extendCircleMembership(ctx, payment, charge)
    }
    return 'paid'
  },
})

export const recordRefund = internalMutation({
  args: { reference: v.string(), amount: v.int64() },
  handler: async (ctx, { reference, amount }) => {
    const payment = await paymentOf(ctx, reference)
    if (!payment || payment.status === 'started') return
    const before = payment.refunded ?? 0n
    const refunded = amount > before ? amount : before
    const total = payment.chargeAmount ?? payment.amount
    const whole = refunded >= total
    const kept = payment.amount > refunded ? payment.amount - refunded : 0n
    const shares =
      payment.kind === 'tip' || payment.kind === 'personal'
        ? payment.chargeAmount === undefined
          ? legacyGiftShares(kept)
          : refundedGiftShares(
              settledGiftShares(
                payment.amount,
                payment.chargeAmount,
                payment.fee ?? 0n,
              ),
              refunded,
            )
        : null
    await ctx.db.patch(payment._id, {
      refunded,
      status: whole ? 'refunded' : payment.status,
      ...(shares
        ? { commission: shares.commission, creatorShare: shares.creatorShare }
        : {}),
    })
  },
})

export const refund = internalAction({
  args: { reference: v.string() },
  handler: async (_ctx, { reference }) => {
    const data = await callPaystack('/refund', { transaction: reference })
    return textField(data, 'status')
  },
})

export const ownPayment = internalQuery({
  args: { reference: v.string(), userId: v.string() },
  handler: async (ctx, { reference, userId }) => {
    const payment = await paymentOf(ctx, reference)
    if (!payment || payment.userId !== userId) return null
    const creator = payment.creatorId
      ? await visibleCreator(ctx, payment.creatorId)
      : null
    return {
      kind: payment.kind,
      term: payment.term ?? null,
      status: payment.status,
      mode: payment.mode,
      provider: payment.provider ?? 'paystack',
      amount: showNaira(payment.amount),
      charged: showNaira(payment.chargeAmount ?? payment.amount),
      refunded: payment.refunded ? showNaira(payment.refunded) : null,
      creatorId: creator?.id ?? null,
      creatorName: creator?.name ?? null,
      thanksNote: creator?.thanksNote ?? null,
      giftCode: payment.status === 'paid' ? (payment.giftCode ?? null) : null,
    }
  },
})

type OwnPayment = {
  kind: Doc<'payments'>['kind']
  term: Doc<'payments'>['term'] | null
  status: PaymentStatus
  mode: Doc<'payments'>['mode']
  provider: 'paystack' | 'whop'
  amount: string
  charged: string
  refunded: string | null
  creatorId: string | null
  creatorName: string | null
  thanksNote: string | null
  giftCode: string | null
}

export const paymentForCheck = internalQuery({
  args: { reference: v.string(), userId: v.string() },
  handler: async (ctx, { reference, userId }) => {
    const payment = await paymentOf(ctx, reference)
    if (!payment || payment.userId !== userId) return null
    return { createdAt: payment.createdAt }
  },
})

async function checkWhopGift(
  ctx: ActionCtx,
  reference: string,
  paymentId: string | undefined,
  createdAt: number,
) {
  const config = whopGiftConfig()
  if (!config) return
  let found: unknown = null
  if (paymentId) {
    found = await getWhopPayment(paymentId)
  } else {
    const rows = await listRecentWhopGiftPayments(createdAt - 5 * 60 * 1000)
    found =
      rows.find(
        (row) =>
          textField(row, 'metadata', 'kind') === 'gift' &&
          textField(row, 'metadata', 'reference') === reference,
      ) ?? null
  }
  if (!found) return
  if (textField(found, 'metadata', 'kind') !== 'gift') return
  if (textField(found, 'metadata', 'reference') !== reference) return
  const account = textField(found, 'account_id')
  if (account && account !== config.accountId) return
  const product = textField(found, 'product_id')
  if (product && product !== config.productId) return
  const event = normalizeWhopPayment(found)
  if (!event) return
  if (event.event !== 'payment.succeeded' && event.event !== 'payment.failed') {
    return
  }
  await ctx.runMutation(internal.whop.applyGiftEvent, event)
}

export const confirm = action({
  args: { reference: v.string(), paymentId: v.optional(v.string()) },
  handler: async (
    ctx,
    { reference, paymentId },
  ): Promise<OwnPayment | null> => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) throw new ConvexError('Sign in required')
    const mine = { reference, userId: identity.subject }
    const known = await ctx.runQuery(internal.payments.ownPayment, mine)
    if (known?.status !== 'started') return known
    if (known.provider === 'whop') {
      const target = await ctx.runQuery(internal.payments.paymentForCheck, mine)
      if (target) {
        await checkWhopGift(ctx, reference, paymentId, target.createdAt)
      }
      return ctx.runQuery(internal.payments.ownPayment, mine)
    }
    const data = await callPaystack(
      `/transaction/verify/${encodeURIComponent(reference)}`,
    )
    const result = textField(data, 'status')
    const charge = result === 'success' ? readCharge(data) : null
    if (charge) await ctx.runMutation(internal.payments.settle, charge)
    if (result === 'failed') {
      await ctx.runMutation(internal.payments.fail, { reference })
    }
    return ctx.runQuery(internal.payments.ownPayment, mine)
  },
})

export const giftPage = query({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const payment = await ctx.db
      .query('payments')
      .withIndex('by_gift_code', (q) => q.eq('giftCode', code))
      .unique()
    if (payment?.status !== 'paid' || !payment.creatorId || !payment.workId) {
      return null
    }
    const creator = await visibleCreator(ctx, payment.creatorId)
    const work = await visibleWork(ctx, payment.workId)
    if (!creator || !work) return null
    return {
      forName: payment.forName ?? '',
      greeting: payment.greeting ?? null,
      test: payment.mode === 'test',
      creatorName: creator.name,
      creatorId: creator.id,
      work: await presentWork(ctx, work),
    }
  },
})

const LISTED_GIFTS = 20

export const earnings = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx)
    const mode = giftLedgerMode()
    if (!userId || !mode) return null
    const creator = await ctx.db
      .query('creators')
      .withIndex('by_owner', (q) => q.eq('ownerId', userId))
      .first()
    if (!creator) return null
    const rows = await ctx.db
      .query('payments')
      .withIndex('by_creator', (q) => q.eq('creatorId', creator.id))
      .order('desc')
      .collect()
    const gifts = rows.filter(
      (row) =>
        row.mode === mode &&
        (row.kind === 'tip' || row.kind === 'personal') &&
        (row.status === 'paid' || row.status === 'refunded'),
    )
    const kept = (gift: Doc<'payments'>) =>
      gift.amount > (gift.refunded ?? 0n)
        ? gift.amount - (gift.refunded ?? 0n)
        : 0n
    const legacyFor = (gift: Doc<'payments'>) => legacyGiftShares(kept(gift))
    const commissionFor = (gift: Doc<'payments'>) =>
      gift.commission ?? legacyFor(gift).commission
    const shareFor = (gift: Doc<'payments'>) =>
      gift.creatorShare ?? legacyFor(gift).creatorShare
    const gross = gifts.reduce((sum, gift) => sum + shareFor(gift), 0n)
    const fees = gifts.reduce((sum, gift) => sum + (gift.fee ?? 0n), 0n)
    const commission = gifts.reduce(
      (sum, gift) => sum + commissionFor(gift),
      0n,
    )
    const creatorShare = gifts.reduce((sum, gift) => sum + shareFor(gift), 0n)
    return {
      test: mode === 'test',
      total: showNaira(gross),
      gross: showNaira(gross),
      fee: showNaira(fees),
      commission: showNaira(commission),
      creatorShare: showNaira(creatorShare),
      legacy: gifts.some((gift) => gift.chargeAmount === undefined),
      current: gifts.some((gift) => gift.chargeAmount !== undefined),
      gifts: gifts.slice(0, LISTED_GIFTS).map((gift) => ({
        id: gift._id,
        kind: gift.kind,
        name: gift.publicName ?? null,
        referrer: gift.referrer ?? null,
        amount: showNaira(shareFor(gift)),
        returned: gift.refunded ? showNaira(gift.refunded) : null,
        at: gift.paidAt ?? gift.createdAt,
      })),
    }
  },
})

export const giftCreators = query({
  args: {},
  handler: async (ctx) => {
    const creators = (await ctx.db.query('creators').collect()).filter(
      (creator) => creator.hiddenAt === undefined,
    )
    const rows = await Promise.all(
      creators.map(async (creator) => {
        const works = await ctx.db
          .query('works')
          .withIndex('by_creator', (q) => q.eq('creatorId', creator.id))
          .collect()
        if (!works.some((work) => work.hiddenAt === undefined)) return null
        return {
          id: creator.id,
          name: creator.name,
          place: creator.place,
          medium: creator.medium,
          genre: creator.genre,
          about: creator.about,
        }
      }),
    )
    return rows
      .filter((row): row is NonNullable<typeof row> => row !== null)
      .sort((a, b) => a.name.localeCompare(b.name))
  },
})

export const giftCreator = query({
  args: { creatorId: v.string() },
  handler: async (ctx, { creatorId }) => {
    const creator = await visibleCreator(ctx, creatorId)
    if (!creator) return null
    const works = await ctx.db
      .query('works')
      .withIndex('by_creator', (q) => q.eq('creatorId', creator.id))
      .collect()
    const visible = works.filter((work) => work.hiddenAt === undefined)
    return {
      id: creator.id,
      name: creator.name,
      place: creator.place,
      medium: creator.medium,
      genre: creator.genre,
      mood: creator.mood,
      about: creator.about,
      thanksNote: creator.thanksNote ?? null,
      works: await Promise.all(visible.map((work) => presentWork(ctx, work))),
      mode: paymentMode(),
    }
  },
})
