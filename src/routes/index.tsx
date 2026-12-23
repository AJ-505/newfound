import { createFileRoute } from '@tanstack/react-router'
import { DiscoverPage } from '#/discover/DiscoverPage'

export const Route = createFileRoute('/')({
  component: DiscoverPage,
})
