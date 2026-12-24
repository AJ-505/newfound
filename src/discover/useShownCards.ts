import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import { useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'
import type { Catalogue } from '#/catalogue/catalogue'

export function useShownCards(
  root: RefObject<HTMLElement | null>,
  view: string | null,
  catalogue: Catalogue,
) {
  const markShown = useMutation(api.events.markShown)
  const shown = useRef(new Set<string>())

  useEffect(() => {
    if (view === null || !root.current) return
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries) {
          if (!isIntersecting) continue
          observer.unobserve(target)
          const { creatorId, workId } = (target as HTMLElement).dataset
          if (!creatorId || !workId || shown.current.has(creatorId)) continue
          shown.current.add(creatorId)
          markShown({ creatorId, workId }).catch(() => undefined)
        }
      },
      { threshold: 0.35 },
    )
    root.current
      .querySelectorAll('[data-creator-id]')
      .forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [root, view, catalogue, markShown])
}
