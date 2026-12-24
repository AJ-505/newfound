import { useEffect } from 'react'
import type { Pick } from '#/taste/recommend'

export function useTones(ranked: readonly Pick[]) {
  const first = ranked[0]?.creator.works[0].tone
  const second = ranked[1]?.creator.works[0].tone ?? first
  useEffect(() => {
    if (first) document.body.style.setProperty('--tone-a', first)
    if (second) document.body.style.setProperty('--tone-b', second)
  }, [first, second])
}
