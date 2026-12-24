import type { MutationCtx } from './_generated/server'
import type { Doc } from './_generated/dataModel'
import { closeWorkReports } from './moderation'

export async function deleteWork(ctx: MutationCtx, work: Doc<'works'>) {
  const files = [
    work.imageStorageId,
    work.audioStorageId,
    work.videoStorageId,
  ].filter((file) => file !== undefined)
  for (const file of files) await ctx.storage.delete(file)
  await closeWorkReports(ctx, work.id)
  await ctx.db.delete(work._id)
}
