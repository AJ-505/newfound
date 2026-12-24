import { createFileRoute } from '@tanstack/react-router'
import { PaidPage } from '#/payments/PaidPage'

export const Route = createFileRoute('/paid')({
  validateSearch: (search): { reference: string } => ({
    reference: typeof search.reference === 'string' ? search.reference : '',
  }),
  component: function Paid() {
    return <PaidPage reference={Route.useSearch().reference} />
  },
})
