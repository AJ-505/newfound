import { useAction, usePaginatedQuery, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import type { Creator } from '#/catalogue/catalogue'
import { useCheckout } from '#/payments/useCheckout'

const day = (at: number) =>
  new Date(at).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

interface PostWorkData {
  title: string
  image: string | null
  audio: string | null
  video: string | null
}

function PostWork({ work }: { work: PostWorkData }) {
  return (
    <div className="circle-work">
      {work.video ? (
        <video
          controls
          preload="metadata"
          poster={work.image ?? undefined}
          src={work.video}
        />
      ) : work.image ? (
        <img src={work.image} alt={work.title} loading="lazy" />
      ) : null}
      {work.audio ? (
        <audio controls preload="metadata" src={work.audio} />
      ) : null}
      <p className="name">{work.title}</p>
    </div>
  )
}

function JoinButtons({
  creatorId,
  monthly,
  yearly,
}: {
  creatorId: string
  monthly: string
  yearly: string
}) {
  const startJoin = useAction(api.payments.startCircleJoin)
  const monthlyPay = useCheckout(() =>
    startJoin({ creatorId, plan: 'monthly' }),
  )
  const yearlyPay = useCheckout(() => startJoin({ creatorId, plan: 'yearly' }))
  const busy = monthlyPay.busy || yearlyPay.busy
  const error = monthlyPay.error || yearlyPay.error
  return (
    <div className="circle-join">
      <div className="circle-buttons">
        <button
          className="main-action"
          type="button"
          disabled={busy}
          onClick={() => void yearlyPay.pay()}
        >
          {yearlyPay.busy ? 'Opening Paystack…' : `Join yearly · ${yearly}`}
        </button>
        <button
          className="plain"
          type="button"
          disabled={busy}
          onClick={() => void monthlyPay.pay()}
        >
          {monthlyPay.busy ? 'Opening Paystack…' : `Join monthly · ${monthly}`}
        </button>
      </div>
      <p className="circle-note">
        Yearly gives 12 months for the price of 10. One payment, no auto-renew.
      </p>
      {error ? <p className="form-error">{error}</p> : null}
    </div>
  )
}

export function CirclePanel({ creator }: { creator: Creator }) {
  const overview = useQuery(api.circle.overview, { creatorId: creator.id })
  const { results, status, loadMore } = usePaginatedQuery(
    api.circle.posts,
    { creatorId: creator.id },
    { initialNumItems: 8 },
  )
  if (!overview) return null
  if (!overview.circle) {
    if (!overview.owner) return null
    return (
      <section className="circle glass" aria-label="Your circle">
        <p className="circle-kicker">Creator circle</p>
        <h2>Start your circle</h2>
        <p className="circle-note">
          Set a monthly amount and write posts for your biggest fans.
        </p>
        <a className="main-action" href="/studio">
          Open your studio
        </a>
      </section>
    )
  }
  const { circle, membership, owner, canView } = overview
  return (
    <section className="circle glass" aria-label={`${creator.name} circle`}>
      <p className="circle-kicker">Creator circle</p>
      <h2>
        {membership
          ? `You are in ${creator.name}'s circle`
          : `Join ${creator.name}'s circle`}
      </h2>
      <p className="circle-pitch">{circle.pitch}</p>
      {membership ? (
        <p className="circle-status">
          Member until {day(membership.paidUntil)}
          {membership.foundingNo
            ? ` · Founding member #${membership.foundingNo}`
            : ''}
        </p>
      ) : null}
      {owner ? (
        <p className="circle-note">
          You run this circle. Write a post in your studio.{' '}
          <a href="/studio">Open your studio</a>
        </p>
      ) : membership ? null : (
        <JoinButtons
          creatorId={creator.id}
          monthly={circle.monthly}
          yearly={circle.yearly}
        />
      )}
      <p className="circle-count">
        {overview.memberCount}{' '}
        {overview.memberCount === 1 ? 'member' : 'members'} · {circle.monthly} a
        month or {circle.yearly} a year
      </p>
      {results.length > 0 || canView ? (
        <div className="circle-posts">
          <h3>Members-only posts</h3>
          {results.length === 0 ? (
            <p className="circle-note">No posts yet.</p>
          ) : null}
          {results.map((post) =>
            post.locked ? (
              <article className="circle-post locked" key={post.id}>
                <p className="circle-post-meta">
                  Members-only post · {day(post.createdAt)}
                </p>
                <p className="circle-note">
                  Join the circle to read this post.
                </p>
              </article>
            ) : (
              <article className="circle-post" key={post.id}>
                <p className="circle-post-meta">{day(post.createdAt)}</p>
                <p className="circle-post-body">{post.body}</p>
                {post.work ? <PostWork work={post.work} /> : null}
              </article>
            ),
          )}
          {status === 'CanLoadMore' ? (
            <button className="plain" type="button" onClick={() => loadMore(8)}>
              Load more posts
            </button>
          ) : null}
          {status === 'LoadingMore' ? (
            <p className="circle-note">Loading more…</p>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}
