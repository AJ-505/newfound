import { createFileRoute } from '@tanstack/react-router'
import { DiscoverPage } from '#/discover/DiscoverPage'
import { defaultCard, loadCreatorCard, shareHead } from '#/share/meta'

export const Route = createFileRoute('/creator/$creatorId')({
  loader: async ({ params }) => loadCreatorCard(params.creatorId),
  head: ({ loaderData }) => shareHead(loaderData ?? defaultCard()),
  component: function CreatorRoute() {
    const { creatorId } = Route.useParams()
    return <DiscoverPage creatorId={creatorId} />
  },
})
