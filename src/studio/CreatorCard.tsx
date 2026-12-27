import { useState } from 'react'
import { useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { CreatorLinks } from '#/discover/CreatorLinks'
import { errorText } from '#/shell/errors'
import { label } from './label'
import { ProfileForm } from './ProfileForm'
import type { Studio, StudioCreator, StudioWork } from './studio'

const people = (count: number) =>
  `${count} ${count === 1 ? 'person' : 'people'}`

function OwnWork({ work }: { work: StudioWork }) {
  const removeWork = useMutation(api.studio.removeWork)
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState('')

  const remove = async () => {
    try {
      await removeWork({ workId: work.id })
    } catch (caught) {
      setError(errorText(caught))
    }
  }

  return (
    <article className="studio-work">
      <div className="studio-thumb">
        {work.image ? (
          <img src={work.image} alt="" />
        ) : (
          <span className="fallback">
            <span>{work.title}</span>
          </span>
        )}
      </div>
      <div className="studio-words">
        <p className="name">{work.title}</p>
        <p className="kind">
          {error || (work.hidden ? 'Hidden by Newfound' : label(work.kind))}
        </p>
      </div>
      {asking ? (
        <>
          <button className="plain" type="button" onClick={remove}>
            Remove for good
          </button>
          <button
            className="plain"
            type="button"
            onClick={() => setAsking(false)}
          >
            Keep
          </button>
        </>
      ) : (
        <button className="plain" type="button" onClick={() => setAsking(true)}>
          Remove
        </button>
      )}
    </article>
  )
}

export function CreatorCard({
  creator,
  works,
  seenBy,
}: {
  creator: StudioCreator
  works: Studio['works']
  seenBy: number
}) {
  const [editing, setEditing] = useState(false)
  if (editing) {
    return (
      <section className="studio-card glass">
        <h1>Edit your page</h1>
        <ProfileForm creator={creator} onSaved={() => setEditing(false)} />
        <button
          className="plain studio-cancel"
          type="button"
          onClick={() => setEditing(false)}
        >
          Cancel
        </button>
      </section>
    )
  }
  return (
    <section className="studio-card glass">
      <p className="studio-kicker">Your creator page</p>
      <h1>{creator.name}</h1>
      <p className="studio-lead">
        {[
          `${label(creator.medium)}, ${creator.place}`,
          label(creator.genre),
          label(creator.mood),
          creator.language,
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <p className="studio-about">{creator.about}</p>
      <CreatorLinks links={creator.links ?? []} />
      <p className="studio-seen">
        {creator.hidden
          ? 'Newfound has hidden your page. Other people cannot see it.'
          : `Discover has shown you to ${people(seenBy)}.`}
      </p>
      <div className="actions">
        {works.length > 0 ? (
          <a
            className="main-action"
            href={`/creator/${encodeURIComponent(creator.id)}`}
          >
            Share my page
          </a>
        ) : null}
        <button
          className="plain"
          type="button"
          onClick={() => setEditing(true)}
        >
          Edit my page
        </button>
      </div>
      <div className="studio-works">
        {works.length === 0 ? (
          <p className="studio-empty">
            No work yet. Add your first work so that people can find you.
          </p>
        ) : (
          works.map((work) => <OwnWork key={work.id} work={work} />)
        )}
      </div>
    </section>
  )
}
