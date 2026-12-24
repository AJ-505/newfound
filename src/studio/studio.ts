import type { FunctionReturnType } from 'convex/server'
import type { api } from '../../convex/_generated/api'

export type Studio = NonNullable<
  FunctionReturnType<typeof api.studio.studioData>
>
export type StudioCreator = NonNullable<Studio['creator']>
export type StudioWork = Studio['works'][number]
