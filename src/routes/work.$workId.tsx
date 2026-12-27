import { createFileRoute } from '@tanstack/react-router'
import { DiscoverPage } from '#/discover/DiscoverPage'
import { defaultCard, loadWorkCard, shareHead } from '#/share/meta'

export const Route = createFileRoute('/work/$workId')({
  loader: async ({ params }) => loadWorkCard(params.workId),
  head: ({ loaderData }) => shareHead(loaderData ?? defaultCard()),
  component: function WorkRoute() {
    const { workId } = Route.useParams()
    return <DiscoverPage workId={workId} />
  },
})
