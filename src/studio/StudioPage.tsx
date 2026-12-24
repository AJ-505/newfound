import { useClerk } from '@clerk/tanstack-react-start'
import { useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { AddWork } from './AddWork'
import { CreatorCard } from './CreatorCard'
import { InviteCreator } from './InviteCreator'
import { ProfileForm } from './ProfileForm'
import type { Studio } from './studio'

function StudioBody({
  studio,
  inviteCode,
}: {
  studio: Studio
  inviteCode: string
}) {
  const { creator, works, invites, seenBy } = studio
  if (!creator) {
    return (
      <section className="studio-card glass">
        <h1>Make your creator page</h1>
        <p className="studio-lead">
          Show your pictures, songs or films on Newfound.
        </p>
        <ProfileForm inviteCode={inviteCode} />
      </section>
    )
  }
  return (
    <>
      <CreatorCard creator={creator} works={works} seenBy={seenBy} />
      <AddWork key={creator.medium} creator={creator} />
      <InviteCreator invites={invites} />
    </>
  )
}

export function StudioPage({ inviteCode }: { inviteCode: string }) {
  const studio = useQuery(api.studio.studioData)
  const { signOut } = useClerk()
  return (
    <>
      <header className="top glass">
        <span className="mark" aria-hidden="true" />
        <span className="word">Newfound</span>
        <a className="member push" href="/">
          Discover
        </a>
        <button
          className="member"
          type="button"
          onClick={() => void signOut({ redirectUrl: '/' })}
        >
          Sign out
        </button>
      </header>
      <main className="studio">
        {studio ? (
          <StudioBody studio={studio} inviteCode={inviteCode} />
        ) : (
          <div className="none">
            <h2>Loading your creator page…</h2>
          </div>
        )}
      </main>
    </>
  )
}
