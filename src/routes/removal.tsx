import { createFileRoute } from '@tanstack/react-router'
import { RemovalPage } from '#/safety/RemovalPage'

export const Route = createFileRoute('/removal')({ component: RemovalPage })
