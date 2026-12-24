import { createFileRoute } from '@tanstack/react-router'
import { RulesPage } from '#/safety/RulesPage'

export const Route = createFileRoute('/rules')({ component: RulesPage })
