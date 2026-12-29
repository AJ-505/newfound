import { useEffect } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { PageFrame } from '#/shell/PageFrame'

export const Route = createFileRoute('/invite/$code')({
  validateSearch: (search: Record<string, unknown>): { ref?: string } =>
    typeof search.ref === 'string' ? { ref: search.ref } : {},
  component: InvitePage,
})

function InvitePage() {
  const { code } = Route.useParams()
  const { ref } = Route.useSearch()
  const info = useQuery(api.studio.inviteInfo, { code }) as
    | {
        status: 'open' | 'used' | 'missing'
        inviterName: string | null
        creatorId: string | null
      }
    | undefined
  const creatorId = info?.status === 'used' ? info.creatorId : null

  useEffect(() => {
    if (!creatorId) return
    const query = ref ? `?ref=${encodeURIComponent(ref)}` : ''
    window.location.replace(`/gift/to/${encodeURIComponent(creatorId)}${query}`)
  }, [creatorId, ref])

  return (
    <PageFrame>
      <section className="studio-card glass">
        <p className="studio-kicker">Invite</p>
        {!info ? (
          <h1>Checking this invite…</h1>
        ) : info.status === 'open' ? (
          <>
            <h1>{info.inviterName} invited you to Newfound</h1>
            <p className="studio-lead">
              Make your own creator page, add your pictures, songs or films, and
              show your work to people who want to find new African creators.
            </p>
            <a
              className="main-action"
              href={`/studio?invite=${encodeURIComponent(code)}`}
            >
              Join as a creator
            </a>
          </>
        ) : info.status === 'used' && creatorId ? (
          <h1>Opening gift page…</h1>
        ) : info.status === 'used' ? (
          <>
            <h1>This invite link was already used</h1>
            <p className="studio-lead">
              You can still make your own creator page from your studio.
            </p>
            <a className="main-action" href="/studio">
              Open studio
            </a>
          </>
        ) : (
          <>
            <h1>This invite link is not valid</h1>
            <p className="studio-lead">
              Ask the creator who sent it for a new link, or make a profile from
              your studio.
            </p>
            <a className="main-action" href="/studio">
              Open studio
            </a>
          </>
        )}
      </section>
    </PageFrame>
  )
}
