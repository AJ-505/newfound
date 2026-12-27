import { useEffect, useState } from 'react'
import { useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { WALL } from './copy'
import { activeGiftLine } from './rules'

export function GiftWall({
  creator,
}: {
  creator: { id: string; name: string; thanksNote?: string | null }
}) {
  const wall = useQuery(api.gifts.recent, { creatorId: creator.id })
  const viewer = useQuery(api.discover.viewer)
  const [now, setNow] = useState(0)
  useEffect(() => {
    queueMicrotask(() => setNow(Date.now()))
  }, [viewer, wall])
  if (!wall) return null
  const mine = activeGiftLine(
    creator.name,
    viewer?.gifts ?? [],
    creator.id,
    now || wall.recent[0]?.at || 0,
  )
  const note = creator.thanksNote ?? undefined
  return (
    <section className="gift-wall glass" aria-label={WALL.header(creator.name)}>
      <h2>{WALL.header(creator.name)}</h2>
      {wall.count > 0 ? (
        <p className="gift-wall-count">{WALL.count(wall.count)}</p>
      ) : null}
      {note ? (
        <p className="gift-wall-note">{WALL.note(creator.name, note)}</p>
      ) : null}
      {wall.count > 0 && wall.first ? (
        <p className="gift-wall-first">{WALL.first(wall.first.name)}</p>
      ) : null}
      {wall.count === 0 ? (
        <p className="gift-wall-empty">{WALL.empty}</p>
      ) : (
        <ul className="gift-wall-list">
          {wall.recent.map((item, index) => (
            <li className="gift-wall-row" key={`${item.at}-${index}`}>
              {WALL.row(item.kind, item.name)}
            </li>
          ))}
        </ul>
      )}
      {mine ? <p className="gift-wall-mine">{mine}</p> : null}
    </section>
  )
}
