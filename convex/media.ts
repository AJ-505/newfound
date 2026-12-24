import type { Doc } from './_generated/dataModel'
import type { QueryCtx } from './_generated/server'

export async function presentWork(ctx: QueryCtx, work: Doc<'works'>) {
  const [image, audio, video] = await Promise.all(
    [work.imageStorageId, work.audioStorageId, work.videoStorageId].map((id) =>
      id ? ctx.storage.getUrl(id) : null,
    ),
  )
  return {
    id: work.id,
    title: work.title,
    kind: work.kind,
    image: image ?? null,
    audio: audio ?? null,
    video: video ?? null,
    width: work.width ?? null,
    height: work.height ?? null,
    seconds: work.seconds ?? null,
  }
}
