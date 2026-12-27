import { createFileRoute } from '@tanstack/react-router'
import { ListedPage } from '#/listed/ListedPage'

export const Route = createFileRoute('/listed/$listedId')({
  validateSearch: (search: Record<string, unknown>): { claim?: string } =>
    typeof search.claim === 'string' ? { claim: search.claim } : {},
  head: () => ({
    meta: [
      { title: 'Found on the web · Newfound' },
      {
        name: 'description',
        content:
          'A real creator found on the web who is not on Newfound yet. Open their public pages, or claim the page if it is yours.',
      },
    ],
  }),
  component: function ListedRoute() {
    const { listedId } = Route.useParams()
    const { claim } = Route.useSearch()
    return <ListedPage listedId={listedId} claimWanted={claim === '1'} />
  },
})
