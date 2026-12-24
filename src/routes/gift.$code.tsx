import { createFileRoute } from '@tanstack/react-router'
import { GiftPage } from '#/payments/GiftPage'

export const Route = createFileRoute('/gift/$code')({
  component: function Gift() {
    return <GiftPage code={Route.useParams().code} />
  },
})
