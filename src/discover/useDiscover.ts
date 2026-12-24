import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '@clerk/tanstack-react-start'
import { useConvex, useMutation, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { buildCatalogue } from '#/catalogue/catalogue'
import type { PlacedWork } from '#/catalogue/catalogue'
import { mergeCreators } from '#/catalogue/merge'
import type { FeedData } from '#/catalogue/merge'
import type { Interests } from '#/catalogue/vocabulary'
import type { Moment } from '#/taste/recommend'
import { responseFor } from '#/taste/response'
import type { Action } from '#/taste/response'
import { isTasteEvent } from '#/taste/taste'
import type { Taste } from '#/taste/taste'

const NO_FEED: FeedData = { realCreators: [], stats: [], responses: [] }

export type Discover = NonNullable<ReturnType<typeof useDiscover>>

function useFeedOnce() {
  const convex = useConvex()
  const [loaded, setLoaded] = useState<{ feed: FeedData; at: number } | null>(
    null,
  )
  useEffect(() => {
    let wanted = true
    const keep = (feed: FeedData) => {
      if (wanted) setLoaded({ feed, at: Date.now() })
    }
    convex
      .query(api.discover.feed, {})
      .then(keep)
      .catch(() => keep(NO_FEED))
    return () => {
      wanted = false
    }
  }, [convex])
  return loaded
}

export function useDiscover() {
  const { userId } = useAuth()
  const loaded = useFeedOnce()
  const viewer = useQuery(api.discover.viewer)
  const record = useMutation(api.events.record)
  const setInterests = useMutation(api.people.setInterests)
  const toggle = useMutation(api.likes.toggle).withOptimisticUpdate(
    (store, { workId }) => {
      const current = store.getQuery(api.discover.viewer)
      if (!current) return
      const likes = current.likes.includes(workId)
        ? current.likes.filter((id) => id !== workId)
        : [...current.likes, workId]
      store.setQuery(api.discover.viewer, {}, { ...current, likes })
    },
  )

  const catalogue = useMemo(
    () => buildCatalogue(mergeCreators(loaded?.feed)),
    [loaded],
  )
  const moment = useMemo<Moment>(
    () => ({
      now: loaded?.at ?? 0,
      seed: userId ?? 'newfound',
      responses: loaded?.feed.responses ?? [],
    }),
    [userId, loaded],
  )
  const taste = useMemo<Taste | null>(
    () =>
      viewer
        ? {
            interests: viewer.interests,
            events: viewer.events
              .map((event) => ({ ...event, workId: event.workId ?? '' }))
              .filter(isTasteEvent),
          }
        : null,
    [viewer],
  )
  const liked = useMemo(() => new Set(viewer?.likes), [viewer?.likes])

  if (!loaded || !taste) return null
  return {
    catalogue,
    moment,
    taste,
    liked,
    interests: taste.interests,
    respond: (work: PlacedWork, action: Action) => {
      const type = responseFor(work, action, taste.events, Date.now())
      record({ creatorId: work.creator.id, workId: work.id, type }).catch(
        () => undefined,
      )
    },
    toggleLike: (work: PlacedWork) => {
      toggle({ workId: work.id, creatorId: work.creator.id }).catch(
        () => undefined,
      )
    },
    saveInterests: (interests: Interests) => {
      setInterests(interests).catch(() => undefined)
    },
  }
}
