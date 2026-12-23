import { createFileRoute } from '@tanstack/react-router'
import { StudioPage } from '#/studio/StudioPage'

export const Route = createFileRoute('/studio')({
  validateSearch: (search: Record<string, unknown>) => ({
    invite: typeof search.invite === 'string' ? search.invite : undefined,
  }),
  component: StudioRoute,
})

function StudioRoute() {
  const search = Route.useSearch()
  return <StudioPage inviteCode={search.invite ?? ''} />
}
