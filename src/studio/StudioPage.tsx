import { useClerk } from '@clerk/tanstack-react-start'
import { useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { PageFrame } from '#/shell/PageFrame'
import { AddWork } from './AddWork'
import { CircleStudio } from './CircleStudio'
import { CreatorCard } from './CreatorCard'
import { Earnings } from './Earnings'
import { InviteCreator } from './InviteCreator'
import { ProfileForm } from './ProfileForm'
import { GiftLinkShare } from '#/share/GiftLinkShare'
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
      <GiftLinkShare
        creatorId={creator.id}
        creatorName={creator.name}
        variant="studio"
      />
      <AddWork key={creator.medium} creator={creator} />
      <Earnings />
      <CircleStudio key={creator.id} creator={creator} works={works} />
      <InviteCreator invites={invites} />
    </>
  )
}

export function StudioPage({ inviteCode }: { inviteCode: string }) {
  const studio = useQuery(api.studio.studioData)
  const { signOut } = useClerk()
  return (
    <PageFrame
      controls={
        <button
          className="member"
          type="button"
          onClick={() => void signOut({ redirectUrl: '/' })}
        >
          Sign out
        </button>
      }
    >
      {studio ? (
        <StudioBody studio={studio} inviteCode={inviteCode} />
      ) : (
        <div className="none">
          <h2>Loading your creator page…</h2>
        </div>
      )}
    </PageFrame>
  )
}
