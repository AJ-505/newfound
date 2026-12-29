import { ConvexError, v } from 'convex/values'
import { mutation, query } from './_generated/server'
import type { MutationCtx, QueryCtx } from './_generated/server'
import {
  LIMITS,
  MAX_AUDIO_BYTES,
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
  MAX_WORKS,
  WORK_KINDS,
} from './limits'
import { optionalText, requireText, requireUserId, currentUserId } from './lib'
import { presentWork } from './media'
import { GIFT_RULES } from './giftRules'
import { cleanLinks, profileLink } from './links'
import { GENRES, MEDIA, MOODS } from './vocabulary'
import type { Medium } from './vocabulary'
import { deleteWork } from './works'

type StorageId = Parameters<MutationCtx['storage']['getMetadata']>[0]

async function checkUpload(
  ctx: MutationCtx,
  storageId: StorageId,
  maxBytes: number,
  prefix: string,
  label: string,
) {
  const meta = await ctx.storage.getMetadata(storageId)
  if (!meta) throw new ConvexError(`The ${label} file was not found`)
  if (meta.size <= 0) throw new ConvexError(`The ${label} file is empty`)
  if (meta.size > maxBytes) {
    throw new ConvexError(
      `The ${label} file is over the ${Math.round(maxBytes / 1024 / 1024)} MB limit`,
    )
  }
  if (!meta.contentType?.startsWith(prefix)) {
    throw new ConvexError(`The ${label} file has the wrong type`)
  }
  return meta.size
}

function validateProfile(args: {
  name: string
  place: string
  medium: string
  genre: string
  mood: string
  language?: string
  about: string
  thanksNote?: string
}) {
  if (!(MEDIA as readonly string[]).includes(args.medium)) {
    throw new ConvexError('Choose a kind of work')
  }
  const medium = args.medium as Medium
  if (!GENRES[medium].includes(args.genre)) {
    throw new ConvexError('Choose a style for that kind of work')
  }
  if (!(MOODS as readonly string[]).includes(args.mood)) {
    throw new ConvexError('Choose a mood')
  }
  return {
    name: requireText(args.name, 'name', LIMITS.name),
    place: requireText(args.place, 'place', LIMITS.place),
    medium,
    genre: args.genre,
    mood: args.mood,
    language: optionalText(args.language, LIMITS.language),
    about: requireText(args.about, 'short description', LIMITS.about),
    thanksNote: optionalText(args.thanksNote, GIFT_RULES.thanksNoteMax),
  }
}

function makeCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const hex = crypto.randomUUID().replace(/-/g, '')
  let code = ''
  for (let index = 0; index < 10; index += 1) {
    const pair = hex.slice(index * 2, index * 2 + 2)
    code += alphabet[parseInt(pair, 16) % alphabet.length]
  }
  return code
}

const creatorOf = (ctx: MutationCtx | QueryCtx, userId: string) =>
  ctx.db
    .query('creators')
    .withIndex('by_owner', (q) => q.eq('ownerId', userId))
    .unique()

const worksOf = (ctx: MutationCtx | QueryCtx, creatorId: string) =>
  ctx.db
    .query('works')
    .withIndex('by_creator', (q) => q.eq('creatorId', creatorId))
    .collect()

async function requireCreator(ctx: MutationCtx) {
  const userId = await requireUserId(ctx)
  const creator = await creatorOf(ctx, userId)
  if (!creator) throw new ConvexError('Create your page first')
  return creator
}

export const studioData = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx)
    if (!userId) return null
    const creator = await creatorOf(ctx, userId)
    if (!creator) return { creator: null, works: [], invites: [], seenBy: 0 }
    const [works, invites, views] = await Promise.all([
      worksOf(ctx, creator.id),
      ctx.db
        .query('invites')
        .withIndex('by_creator', (q) => q.eq('createdBy', userId))
        .collect(),
      ctx.db
        .query('views')
        .withIndex('by_creator', (q) => q.eq('creatorId', creator.id))
        .collect(),
    ])
    return {
      creator: {
        id: creator.id,
        name: creator.name,
        place: creator.place,
        medium: creator.medium,
        genre: creator.genre,
        mood: creator.mood,
        language: creator.language ?? '',
        about: creator.about,
        links: creator.links ?? [],
        thanksNote: creator.thanksNote ?? '',
        hidden: creator.hiddenAt !== undefined,
      },
      works: await Promise.all(
        works.map(async (work) => ({
          ...(await presentWork(ctx, work)),
          hidden: work.hiddenAt !== undefined,
        })),
      ),
      invites: invites.map((invite) => ({
        code: invite.code,
        used: invite.usedBy !== undefined,
      })),
      seenBy: views.length,
    }
  },
})

export const inviteInfo = query({
  args: { code: v.string() },
  handler: async (ctx, args) => {
    const code = args.code.trim().toUpperCase().slice(0, 20)
    const invite = await ctx.db
      .query('invites')
      .withIndex('by_code', (q) => q.eq('code', code))
      .unique()
    if (!invite) {
      return { status: 'missing' as const, inviterName: null, creatorId: null }
    }
    const inviter = await ctx.db
      .query('creators')
      .withIndex('by_owner', (q) => q.eq('ownerId', invite.createdBy))
      .unique()
    const invited = invite.usedBy
      ? await ctx.db
          .query('creators')
          .withIndex('by_owner', (q) => q.eq('ownerId', invite.usedBy ?? ''))
          .unique()
      : null
    return {
      status: invite.usedBy ? ('used' as const) : ('open' as const),
      inviterName: inviter?.name ?? 'A Newfound creator',
      creatorId: invited?.id ?? null,
    }
  },
})

export const createCreator = mutation({
  args: {
    name: v.string(),
    place: v.string(),
    medium: v.string(),
    genre: v.string(),
    mood: v.string(),
    language: v.optional(v.string()),
    about: v.string(),
    links: v.optional(v.array(profileLink)),
    thanksNote: v.optional(v.string()),
    declare: v.boolean(),
    inviteCode: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    if (!args.declare) {
      throw new ConvexError(
        'Confirm that the profile is yours before you continue',
      )
    }
    const profile = validateProfile(args)
    const links = cleanLinks(args.links)
    const existing = await ctx.db
      .query('creators')
      .withIndex('by_owner', (q) => q.eq('ownerId', userId))
      .unique()
    if (existing) throw new ConvexError('You already have a creator profile')
    let invitedBy: string | undefined
    if (args.inviteCode?.trim()) {
      const code = args.inviteCode.trim().toUpperCase()
      const invite = await ctx.db
        .query('invites')
        .withIndex('by_code', (q) => q.eq('code', code))
        .unique()
      if (!invite) throw new ConvexError('That invite link is not valid')
      if (invite.usedBy)
        throw new ConvexError('That invite link was already used')
      invitedBy = invite.createdBy
      await ctx.db.patch(invite._id, { usedBy: userId, usedAt: Date.now() })
    }
    const now = Date.now()
    const id = crypto.randomUUID()
    await ctx.db.insert('creators', {
      id,
      ownerId: userId,
      ...profile,
      links,
      declaredOwner: true,
      invitedBy,
      createdAt: now,
      updatedAt: now,
    })
    return { id }
  },
})

export const updateCreator = mutation({
  args: {
    name: v.string(),
    place: v.string(),
    medium: v.string(),
    genre: v.string(),
    mood: v.string(),
    language: v.optional(v.string()),
    about: v.string(),
    links: v.optional(v.array(profileLink)),
    thanksNote: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const creator = await requireCreator(ctx)
    const works = await worksOf(ctx, creator.id)
    if (args.medium !== creator.medium && works.length > 0) {
      throw new ConvexError(
        'Remove your work before you change the kind of work',
      )
    }
    const profile = validateProfile(args)
    const links = cleanLinks(args.links)
    await ctx.db.patch(creator._id, {
      ...profile,
      links,
      updatedAt: Date.now(),
    })
    return { id: creator.id }
  },
})

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    const creator = await requireCreator(ctx)
    const works = await worksOf(ctx, creator.id)
    if (works.length >= MAX_WORKS) {
      throw new ConvexError(`A page can hold ${MAX_WORKS} works`)
    }
    return await ctx.storage.generateUploadUrl()
  },
})

const storageId = v.id('_storage')

export const addWork = mutation({
  args: {
    creatorId: v.string(),
    title: v.string(),
    kind: v.union(v.literal('picture'), v.literal('song'), v.literal('film')),
    imageStorageId: v.optional(storageId),
    audioStorageId: v.optional(storageId),
    videoStorageId: v.optional(storageId),
    width: v.optional(v.number()),
    height: v.optional(v.number()),
    seconds: v.optional(v.number()),
    declare: v.boolean(),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    if (!args.declare) {
      throw new ConvexError(
        'Confirm that this work is yours before you upload it',
      )
    }
    if (!(WORK_KINDS as readonly string[]).includes(args.kind)) {
      throw new ConvexError('Choose picture, song or film')
    }
    const creator = await ctx.db
      .query('creators')
      .withIndex('by_app_id', (q) => q.eq('id', args.creatorId))
      .unique()
    if (!creator || creator.ownerId !== userId) {
      throw new ConvexError('You can only add work to your own profile')
    }
    const expectedKind =
      creator.medium === 'music'
        ? 'song'
        : creator.medium === 'film'
          ? 'film'
          : 'picture'
    if (args.kind !== expectedKind) {
      throw new ConvexError('Choose the kind of work that matches your profile')
    }
    const title = requireText(args.title, 'title', LIMITS.title)
    if (args.width !== undefined && (args.width < 1 || args.width > 30000)) {
      throw new ConvexError('The picture size is not valid')
    }
    if (args.height !== undefined && (args.height < 1 || args.height > 30000)) {
      throw new ConvexError('The picture size is not valid')
    }
    if (
      args.seconds !== undefined &&
      (args.seconds < 1 || args.seconds > 14400)
    ) {
      throw new ConvexError('The duration is not valid')
    }
    if (args.imageStorageId) {
      await checkUpload(
        ctx,
        args.imageStorageId,
        MAX_IMAGE_BYTES,
        'image/',
        'picture',
      )
    }
    if (args.kind === 'picture' && !args.imageStorageId) {
      throw new ConvexError('Add a picture file')
    }
    if (args.kind === 'song') {
      if (!args.audioStorageId) throw new ConvexError('Add a song file')
      await checkUpload(
        ctx,
        args.audioStorageId,
        MAX_AUDIO_BYTES,
        'audio/',
        'song',
      )
    }
    if (args.kind === 'film') {
      if (!args.videoStorageId) throw new ConvexError('Add a film file')
      await checkUpload(
        ctx,
        args.videoStorageId,
        MAX_VIDEO_BYTES,
        'video/',
        'film',
      )
    }
    if (args.audioStorageId && args.kind !== 'song') {
      throw new ConvexError('Only a song has an audio file')
    }
    if (args.videoStorageId && args.kind !== 'film') {
      throw new ConvexError('Only a film has a video file')
    }
    const works = await worksOf(ctx, creator.id)
    if (works.length >= MAX_WORKS) {
      throw new ConvexError(`A page can hold ${MAX_WORKS} works`)
    }
    const id = crypto.randomUUID()
    const imageSize = args.imageStorageId
      ? (await ctx.storage.getMetadata(args.imageStorageId))?.size
      : undefined
    const audioSize = args.audioStorageId
      ? (await ctx.storage.getMetadata(args.audioStorageId))?.size
      : undefined
    const videoSize = args.videoStorageId
      ? (await ctx.storage.getMetadata(args.videoStorageId))?.size
      : undefined
    await ctx.db.insert('works', {
      id,
      creatorId: creator.id,
      ownerId: userId,
      title,
      kind: args.kind,
      imageStorageId: args.imageStorageId,
      audioStorageId: args.audioStorageId,
      videoStorageId: args.videoStorageId,
      width: args.width,
      height: args.height,
      seconds: args.seconds,
      imageSize,
      mediaSize: audioSize ?? videoSize,
      declaredOwner: true,
      createdAt: Date.now(),
    })
    return { id }
  },
})

export const removeWork = mutation({
  args: { workId: v.string() },
  handler: async (ctx, { workId }) => {
    const userId = await requireUserId(ctx)
    const work = await ctx.db
      .query('works')
      .withIndex('by_app_id', (q) => q.eq('id', workId))
      .unique()
    if (!work || work.ownerId !== userId) {
      throw new ConvexError('You can only remove your own work')
    }
    await deleteWork(ctx, work)
    return { removed: true }
  },
})

export const createInvite = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx)
    const creator = await ctx.db
      .query('creators')
      .withIndex('by_owner', (q) => q.eq('ownerId', userId))
      .unique()
    if (!creator)
      throw new ConvexError('Create your profile before you invite others')
    let code = makeCode()
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const existing = await ctx.db
        .query('invites')
        .withIndex('by_code', (q) => q.eq('code', code))
        .unique()
      if (!existing) break
      code = makeCode()
    }
    await ctx.db.insert('invites', {
      code,
      createdBy: userId,
      creatorId: creator.id,
      createdAt: Date.now(),
    })
    return { code }
  },
})
