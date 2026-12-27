import { createFileRoute } from '@tanstack/react-router'
import { DiscoverPage } from '#/discover/DiscoverPage'
import { defaultCard, shareHead } from '#/share/meta'

export const Route = createFileRoute('/')({
  validateSearch: (search: Record<string, unknown>): { creator?: string } =>
    typeof search.creator === 'string' ? { creator: search.creator } : {},
  head: () => shareHead(defaultCard()),
  component: DiscoverRoute,
})

function DiscoverRoute() {
  const { creator } = Route.useSearch()
  return <DiscoverPage creatorId={creator} />
}
