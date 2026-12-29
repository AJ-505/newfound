import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'
import { fillFields, profileLink } from './links'

const eventType = v.union(
  v.literal('open'),
  v.literal('play'),
  v.literal('finish'),
  v.literal('repeat'),
  v.literal('skip'),
  v.literal('like'),
  v.literal('gift'),
)

export const reportReason = v.union(
  v.literal('not-theirs'),
  v.literal('harmful'),
  v.literal('other'),
)

export const removalReason = v.union(
  v.literal('my-work'),
  v.literal('about-me'),
  v.literal('other'),
)

export const paymentMode = v.union(v.literal('test'), v.literal('live'))

export const giftKind = v.union(v.literal('tip'), v.literal('personal'))

export const premiumTerm = v.union(v.literal('monthly'), v.literal('yearly'))

export const circlePostKind = v.union(
  v.literal('text'),
  v.literal('picture'),
  v.literal('song'),
  v.literal('film'),
)

export const paymentStatus = v.union(
  v.literal('started'),
  v.literal('paid'),
  v.literal('failed'),
  v.literal('refunded'),
)

const storageId = v.id('_storage')

export default defineSchema({
  people: defineTable({
    userId: v.string(),
    accountKey: v.string(),
    createdAt: v.number(),
  })
    .index('by_user', ['userId'])
    .index('by_account', ['accountKey']),

  interests: defineTable({
    userId: v.string(),
    medium: v.array(v.string()),
    genre: v.array(v.string()),
    mood: v.array(v.string()),
    updatedAt: v.number(),
  }).index('by_user', ['userId']),

  likes: defineTable({
    userId: v.string(),
    workId: v.string(),
    creatorId: v.string(),
    createdAt: v.number(),
  })
    .index('by_user_work', ['userId', 'workId'])
    .index('by_user', ['userId']),

  views: defineTable({
    userId: v.string(),
    accountKey: v.string(),
    creatorId: v.string(),
    workId: v.string(),
    at: v.number(),
  })
    .index('by_user_creator', ['userId', 'creatorId'])
    .index('by_creator', ['creatorId']),

  events: defineTable({
    userId: v.string(),
    accountKey: v.string(),
    creatorId: v.string(),
    workId: v.optional(v.string()),
    type: eventType,
    at: v.number(),
  })
    .index('by_user', ['userId'])
    .index('by_creator', ['creatorId'])
    .index('by_user_creator', ['userId', 'creatorId']),

  creators: defineTable({
    id: v.string(),
    ownerId: v.string(),
    name: v.string(),
    place: v.string(),
    medium: v.string(),
    genre: v.string(),
    mood: v.string(),
    language: v.optional(v.string()),
    about: v.string(),
    links: v.optional(v.array(profileLink)),
    thanksNote: v.optional(v.string()),
    declaredOwner: v.boolean(),
    invitedBy: v.optional(v.string()),
    hiddenAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_owner', ['ownerId'])
    .index('by_inviter', ['invitedBy'])
    .index('by_app_id', ['id']),

  works: defineTable({
    id: v.string(),
    creatorId: v.string(),
    ownerId: v.string(),
    title: v.string(),
    kind: v.union(v.literal('picture'), v.literal('song'), v.literal('film')),
    imageStorageId: v.optional(storageId),
    audioStorageId: v.optional(storageId),
    videoStorageId: v.optional(storageId),
    width: v.optional(v.number()),
    height: v.optional(v.number()),
    seconds: v.optional(v.number()),
    imageSize: v.optional(v.number()),
    mediaSize: v.optional(v.number()),
    declaredOwner: v.boolean(),
    hiddenAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index('by_creator', ['creatorId'])
    .index('by_owner', ['ownerId'])
    .index('by_app_id', ['id']),

  reports: defineTable({
    reporterId: v.string(),
    workId: v.optional(v.string()),
    creatorId: v.string(),
    reason: reportReason,
    createdAt: v.number(),
    closedAt: v.optional(v.number()),
  })
    .index('by_reporter_work', ['reporterId', 'workId'])
    .index('by_work', ['workId'])
    .index('by_creator_work', ['creatorId', 'workId'])
    .index('by_closed', ['closedAt']),

  removals: defineTable({
    what: v.string(),
    reason: removalReason,
    details: v.string(),
    contact: v.string(),
    createdAt: v.number(),
    closedAt: v.optional(v.number()),
  }).index('by_closed', ['closedAt']),

  membershipInterest: defineTable({
    userId: v.string(),
    createdAt: v.number(),
  }).index('by_user', ['userId']),

  payments: defineTable({
    reference: v.string(),
    kind: v.union(v.literal('membership'), v.literal('circle'), giftKind),
    term: v.optional(premiumTerm),
    status: paymentStatus,
    mode: paymentMode,
    provider: v.optional(v.union(v.literal('paystack'), v.literal('whop'))),
    whopPaymentId: v.optional(v.string()),
    usdCents: v.optional(v.int64()),
    userId: v.optional(v.string()),
    creatorId: v.optional(v.string()),
    workId: v.optional(v.string()),
    forName: v.optional(v.string()),
    greeting: v.optional(v.string()),
    publicName: v.optional(v.string()),
    referrer: v.optional(v.string()),
    giftCode: v.optional(v.string()),
    amount: v.int64(),
    chargeAmount: v.optional(v.int64()),
    fee: v.optional(v.int64()),
    commission: v.optional(v.int64()),
    creatorShare: v.optional(v.int64()),
    refunded: v.optional(v.int64()),
    createdAt: v.number(),
    paidAt: v.optional(v.number()),
  })
    .index('by_reference', ['reference'])
    .index('by_user', ['userId'])
    .index('by_creator', ['creatorId'])
    .index('by_gift_code', ['giftCode']),

  memberships: defineTable({
    customer: v.string(),
    mode: paymentMode,
    userId: v.optional(v.string()),
    subscription: v.optional(v.string()),
    status: v.union(
      v.literal('active'),
      v.literal('failing'),
      v.literal('stopping'),
      v.literal('ended'),
    ),
    paidUntil: v.number(),
  })
    .index('by_user', ['userId'])
    .index('by_customer', ['customer']),

  circles: defineTable({
    creatorId: v.string(),
    pitch: v.string(),
    monthlyAmount: v.int64(),
    foundingLimit: v.number(),
    foundingCount: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index('by_creator', ['creatorId']),

  circleMembers: defineTable({
    userId: v.string(),
    creatorId: v.string(),
    plan: premiumTerm,
    mode: paymentMode,
    paidUntil: v.number(),
    foundingNo: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_user_creator', ['userId', 'creatorId'])
    .index('by_creator', ['creatorId'])
    .index('by_user', ['userId']),

  posts: defineTable({
    id: v.string(),
    creatorId: v.string(),
    kind: circlePostKind,
    body: v.string(),
    workId: v.optional(v.string()),
    hiddenAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index('by_app_id', ['id'])
    .index('by_creator_created', ['creatorId', 'createdAt']),

  linkFills: defineTable({
    key: v.string(),
    url: v.string(),
    userId: v.string(),
    status: v.union(v.literal('pending'), v.literal('ready')),
    fields: v.optional(fillFields),
    credits: v.number(),
    createdAt: v.number(),
    claimedAt: v.number(),
    fetchedAt: v.optional(v.number()),
  })
    .index('by_key', ['key'])
    .index('by_user', ['userId']),

  contextBudget: defineTable({
    spent: v.number(),
    reserved: v.number(),
    updatedAt: v.number(),
  }),

  listedCreators: defineTable({
    id: v.string(),
    name: v.string(),
    nameKey: v.string(),
    rank: v.number(),
    artForm: v.string(),
    subGenre: v.string(),
    country: v.string(),
    city: v.string(),
    profileUrl: v.string(),
    otherUrls: v.array(v.string()),
    why: v.string(),
    searchText: v.string(),
    youtubeChannelId: v.optional(v.string()),
    videos: v.optional(
      v.array(v.object({ id: v.string(), title: v.string() })),
    ),
    videosFetchedAt: v.optional(v.number()),
    status: v.union(v.literal('listed'), v.literal('hidden')),
    hiddenAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index('by_app_id', ['id'])
    .index('by_name_key', ['nameKey'])
    .index('by_status_rank', ['status', 'rank', 'createdAt'])
    .searchIndex('search_text', { searchField: 'searchText' }),

  claimRequests: defineTable({
    listedId: v.string(),
    userId: v.string(),
    status: v.union(
      v.literal('open'),
      v.literal('approved'),
      v.literal('closed'),
    ),
    createdAt: v.number(),
  })
    .index('by_listed', ['listedId'])
    .index('by_user', ['userId'])
    .index('by_status', ['status']),

  invites: defineTable({
    code: v.string(),
    createdBy: v.string(),
    creatorId: v.optional(v.string()),
    usedBy: v.optional(v.string()),
    usedAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index('by_code', ['code'])
    .index('by_used', ['usedBy'])
    .index('by_creator', ['createdBy']),
})
