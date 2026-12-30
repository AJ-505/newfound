import { createFileRoute } from '@tanstack/react-router'
import { PaidPage } from '#/payments/PaidPage'

export const Route = createFileRoute('/paid')({
  validateSearch: (search): { reference: string; paymentId?: string } => ({
    reference: typeof search.reference === 'string' ? search.reference : '',
    ...(typeof search.payment_id === 'string' && search.payment_id
      ? { paymentId: search.payment_id }
      : {}),
  }),
  component: function Paid() {
    const search = Route.useSearch()
    return (
      <PaidPage reference={search.reference} paymentId={search.paymentId} />
    )
  },
})
