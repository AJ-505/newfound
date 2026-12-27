import { useMemo, useState } from 'react'
import { useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { cleanReferrer } from '../../convex/giftRules'
import { GIFT_HOME } from '#/gifts/copy'
import { giftStatus } from '#/gifts/status'
import { PublicHeader } from '#/shell/PublicHeader'
import { initialsOf } from '#/share/initials'
import { giftPath } from '#/share/links'

export function GiftLandingPage({ referrer }: { referrer?: string }) {
  const creators = useQuery(api.payments.giftCreators, {})
  const options = useQuery(api.payments.giftOptions)
  const status = giftStatus(options)
  const [search, setSearch] = useState('')
  const ref = cleanReferrer(referrer)
  const term = search.trim().toLowerCase()
  const shown = useMemo(() => {
    const rows = creators ?? []
    if (!term) return rows
    return rows.filter((creator) =>
      [creator.name, creator.place, creator.genre, creator.about]
        .join(' ')
        .toLowerCase()
        .includes(term),
    )
  }, [creators, term])

  return (
    <div className="listed-shell gift-shell">
      <PublicHeader>
        <a className="listed-open" href="/">
          {GIFT_HOME.openNewfound}
        </a>
      </PublicHeader>
      <main className="listed-main gift-main">
        <section className="listed-card glass gift-intro">
          <p className="studio-kicker">{GIFT_HOME.kicker}</p>
          <h1>{GIFT_HOME.title}</h1>
          <p className="listed-lead">{GIFT_HOME.lead}</p>
          {options ? <p className="test-note">{status.line}</p> : null}
          {status.live ? (
            <p className="form-note">{GIFT_HOME.liveNote}</p>
          ) : null}
        </section>

        <section className="gift-ways" aria-label="Ways to give">
          <article className="gift-way glass">
            <h2>{GIFT_HOME.cashTitle}</h2>
            <p>{GIFT_HOME.cashBody}</p>
          </article>
          <article className="gift-way glass">
            <h2>{GIFT_HOME.workTitle}</h2>
            <p>{GIFT_HOME.workBody}</p>
          </article>
          <article className="gift-way glass">
            <h2>{GIFT_HOME.creatorTitle}</h2>
            <p>{GIFT_HOME.creatorBody}</p>
          </article>
        </section>

        <section className="gift-choose" aria-labelledby="gift-choose-title">
          <h2 id="gift-choose-title">{GIFT_HOME.chooseTitle}</h2>
          <label className="gift-search">
            <span className="gift-search-label">Search creators</span>
            <input
              type="search"
              value={search}
              placeholder={GIFT_HOME.choosePlaceholder}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          {creators === undefined ? (
            <p className="listed-lead">Loading…</p>
          ) : creators.length === 0 ? (
            <p className="listed-lead">{GIFT_HOME.chooseEmpty}</p>
          ) : shown.length === 0 ? (
            <p className="listed-lead">{GIFT_HOME.chooseNoMatch}</p>
          ) : (
            <ul className="gift-creators">
              {shown.map((creator) => (
                <li key={creator.id}>
                  <a
                    className="gift-creator-row glass"
                    href={giftPath(creator.id, ref)}
                  >
                    <span
                      className="listed-mark listed-mark-small"
                      aria-hidden="true"
                    >
                      {initialsOf(creator.name)}
                    </span>
                    <span className="gift-creator-words">
                      <strong>{creator.name}</strong>
                      <span>
                        {[creator.genre, creator.place]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </span>
                    <span className="gift-creator-go">
                      {GIFT_HOME.pageKicker}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>

        <p className="gift-creator-note">
          {GIFT_HOME.creatorNote} <a href="/studio">{GIFT_HOME.openStudio}</a>
        </p>
      </main>
    </div>
  )
}
