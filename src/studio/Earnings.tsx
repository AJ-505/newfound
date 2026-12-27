import { useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { STUDIO } from '#/gifts/copy'

const day = (at: number) =>
  new Date(at).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

export function Earnings() {
  const earnings = useQuery(api.payments.earnings)
  if (!earnings) return null
  return (
    <section className="studio-card glass">
      <p className="studio-kicker">Gifts from people</p>
      <h2>{earnings.total}</h2>
      <p className="studio-lead">{STUDIO.ledgerHelper}</p>
      <p className="studio-lead">
        {earnings.test
          ? 'These are test payments. They are not real money.'
          : 'This is before the Paystack fee and the share for Newfound. We will tell you the share before we pay you.'}
      </p>
      {earnings.gifts.length === 0 ? (
        <p className="studio-empty">No gifts yet.</p>
      ) : (
        <ul className="earnings">
          {earnings.gifts.map((gift) => (
            <li key={gift.id}>
              <span>
                {gift.name ?? 'A supporter'} ·{' '}
                {gift.kind === 'personal' ? 'Personal gift' : 'Gift'} ·{' '}
                {day(gift.at)}
              </span>
              <span>
                {gift.amount}
                {gift.returned ? `, ${gift.returned} returned` : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
