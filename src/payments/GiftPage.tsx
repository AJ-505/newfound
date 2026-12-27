import { useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { api } from '../../convex/_generated/api'
import { PageFrame } from '#/shell/PageFrame'

type Gift = NonNullable<FunctionReturnType<typeof api.payments.giftPage>>

function Work({ work }: { work: Gift['work'] }) {
  return (
    <div className="gift-work">
      {work.video ? (
        <video
          controls
          preload="metadata"
          poster={work.image ?? undefined}
          src={work.video}
        />
      ) : work.image ? (
        <img src={work.image} alt={work.title} />
      ) : null}
      {work.audio ? (
        <audio controls preload="metadata" src={work.audio} />
      ) : null}
    </div>
  )
}

export function GiftPage({ code }: { code: string }) {
  const gift = useQuery(api.payments.giftPage, { code })
  if (!gift) {
    return (
      <PageFrame>
        <section className="studio-card glass">
          <h1>
            {gift === undefined
              ? 'Opening your gift…'
              : 'This gift link is not open'}
          </h1>
        </section>
      </PageFrame>
    )
  }
  return (
    <PageFrame>
      <section className="studio-card glass">
        <p className="studio-kicker">
          {gift.test ? 'A test gift' : 'A gift for you'}
        </p>
        <h1>{gift.forName}, this is for you</h1>
        {gift.greeting ? (
          <p className="gift-greeting">{gift.greeting}</p>
        ) : null}
        <Work work={gift.work} />
        <p className="studio-lead">
          {gift.work.title}, by {gift.creatorName}
        </p>
        <a
          className="main-action"
          href={`/?creator=${encodeURIComponent(gift.creatorId)}`}
        >
          See more by {gift.creatorName}
        </a>
      </section>
    </PageFrame>
  )
}
