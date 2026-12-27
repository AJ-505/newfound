import { createFileRoute } from '@tanstack/react-router'
import { DiscoverPage } from '#/discover/DiscoverPage'
import { defaultCard, shareHead } from '#/share/meta'

export const Route = createFileRoute('/')({
  validateSearch: (
    search: Record<string, unknown>,
  ): { creator?: string; gift?: string } => ({
    ...(typeof search.creator === 'string' ? { creator: search.creator } : {}),
    ...(typeof search.gift === 'string' ? { gift: search.gift } : {}),
  }),
  head: () => shareHead(defaultCard()),
  component: DiscoverRoute,
})

function DiscoverRoute() {
  const { creator, gift } = Route.useSearch()
  return <DiscoverPage creatorId={creator} openGift={gift === '1'} />
}
