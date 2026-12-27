import { createFileRoute } from '@tanstack/react-router'
import { GiftLandingPage } from '#/payments/GiftLandingPage'
import { defaultGiftCard, shareHead } from '#/share/meta'

export const Route = createFileRoute('/gift/')({
  validateSearch: (search: Record<string, unknown>): { ref?: string } =>
    typeof search.ref === 'string' ? { ref: search.ref } : {},
  head: () => shareHead(defaultGiftCard()),
  component: function GiftLandingRoute() {
    return <GiftLandingPage referrer={Route.useSearch().ref} />
  },
})
