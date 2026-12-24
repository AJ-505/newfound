import { createFileRoute } from '@tanstack/react-router'
import { DiscoverPage } from '#/discover/DiscoverPage'

export const Route = createFileRoute('/')({
  validateSearch: (search: Record<string, unknown>): { creator?: string } =>
    typeof search.creator === 'string' ? { creator: search.creator } : {},
  component: DiscoverRoute,
})

function DiscoverRoute() {
  const { creator } = Route.useSearch()
  return <DiscoverPage creatorId={creator} />
}
