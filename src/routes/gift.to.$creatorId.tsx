import { createFileRoute } from '@tanstack/react-router'
import { CreatorGiftPage } from '#/payments/CreatorGiftPage'
import { defaultGiftCard, loadGiftCard, shareHead } from '#/share/meta'

export const Route = createFileRoute('/gift/to/$creatorId')({
  validateSearch: (search: Record<string, unknown>): { ref?: string } =>
    typeof search.ref === 'string' ? { ref: search.ref } : {},
  loader: async ({ params }) => loadGiftCard(params.creatorId),
  head: ({ loaderData }) => shareHead(loaderData ?? defaultGiftCard()),
  component: function GiftToRoute() {
    const { creatorId } = Route.useParams()
    return (
      <CreatorGiftPage creatorId={creatorId} referrer={Route.useSearch().ref} />
    )
  },
})
