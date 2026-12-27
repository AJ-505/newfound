import { usePaginatedQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { initialsOf } from '#/share/initials'

const FIELD: Record<string, string> = {
  music: 'Music',
  photography: 'Photography',
  illustration: 'Illustration',
  fashion: 'Fashion',
  painting: 'Painting',
  dance: 'Dance',
  sculpture: 'Sculpture',
  'spoken-word': 'Spoken word',
  drawing: 'Drawing',
  film: 'Film',
  other: 'Art',
}

export function ListedShelf() {
  const { results, status, loadMore } = usePaginatedQuery(
    api.listed.shelf,
    {},
    { initialNumItems: 20 },
  )
  if (results.length === 0 && status !== 'CanLoadMore') return null
  return (
    <section className="listed-shelf" aria-labelledby="listed-shelf-title">
      <div className="listed-shelf-head">
        <p className="listed-shelf-kicker">Found on the web</p>
        <h2 id="listed-shelf-title">Real creators not on Newfound yet</h2>
        <p className="listed-shelf-lead">
          We found these artists on public pages. Open their page to listen on
          YouTube, Audiomack, Instagram and more. Are you one of them? Claim
          your page.
        </p>
      </div>
      <div className="listed-grid">
        {results.map((item) => (
          <a
            className="listed-shelf-card glass"
            key={item.id}
            href={`/listed/${encodeURIComponent(item.id)}`}
          >
            <span className="listed-mark listed-mark-small" aria-hidden="true">
              {initialsOf(item.name)}
            </span>
            <span className="listed-shelf-words">
              <span className="name">{item.name}</span>
              <span className="kind">
                {[
                  FIELD[item.artForm] ?? item.artForm,
                  item.subGenre,
                  item.city || item.country,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
              <span className="kind">{item.why}</span>
            </span>
          </a>
        ))}
      </div>
      {status === 'CanLoadMore' ? (
        <div className="listed-more">
          <button className="plain" type="button" onClick={() => loadMore(20)}>
            Load 20 more
          </button>
        </div>
      ) : null}
      {status === 'LoadingMore' ? (
        <p className="listed-more-note">Loading more…</p>
      ) : null}
    </section>
  )
}
