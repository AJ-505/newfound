import { ConvexError } from 'convex/values'
import type { ActionCtx, MutationCtx, QueryCtx } from './_generated/server'
import { KNOWN_INTERESTS } from './vocabulary'

export async function currentUserId(ctx: MutationCtx | QueryCtx | ActionCtx) {
  const identity = await ctx.auth.getUserIdentity()
  return identity?.subject ?? null
}

export async function requireUserId(ctx: MutationCtx | QueryCtx | ActionCtx) {
  const userId = await currentUserId(ctx)
  if (!userId) throw new ConvexError('Sign in required')
  return userId
}

export async function ensurePerson(ctx: MutationCtx, userId: string) {
  const existing = await ctx.db
    .query('people')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .unique()
  if (existing) return existing
  const accountKey = crypto.randomUUID()
  const id = await ctx.db.insert('people', {
    userId,
    accountKey,
    createdAt: Date.now(),
  })
  const person = await ctx.db.get(id)
  if (!person) throw new ConvexError('Could not create account')
  return person
}

export function requireText(value: string, field: string, max: number) {
  const clean = value.trim().replace(/\s+/g, ' ')
  if (!clean) throw new ConvexError(`Add a ${field}`)
  if (clean.length > max) throw new ConvexError(`The ${field} is too long`)
  return clean
}

export function optionalText(value: string | undefined, max: number) {
  if (value === undefined) return undefined
  const clean = value.trim().replace(/\s+/g, ' ')
  if (!clean) return undefined
  if (clean.length > max) throw new ConvexError('That text is too long')
  return clean
}

export function cleanInterests(
  field: keyof typeof KNOWN_INTERESTS,
  values: readonly string[],
) {
  const allowed = KNOWN_INTERESTS[field]
  if (values.length > 40) throw new ConvexError('Too many interests')
  return [...new Set(values.filter((value) => allowed.has(value)))]
}
