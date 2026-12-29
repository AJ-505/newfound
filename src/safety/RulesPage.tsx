import { useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { GIFT_SHARE } from '#/gifts/copy'
import { giftStatus } from '#/gifts/status'
import { PageFrame } from '#/shell/PageFrame'

export function RulesPage() {
  const options = useQuery(api.payments.giftOptions)
  const status = giftStatus(options)
  return (
    <PageFrame>
      <article className="studio-card glass prose">
        <h1>Rules and privacy</h1>
        <p className="studio-lead">First version, 24 December 2026.</p>

        <h2>Rules</h2>
        <ul>
          <li>Add only work that you made, or work that you may share.</li>
          <li>Make a page only for yourself or for your own group.</li>
          <li>You must be 18 or older to make a creator page.</li>
          <li>
            Do not add pornography, sexual work about a child, or work that asks
            for violence or attacks people for who they are.
          </li>
          <li>Do not make accounts to raise your own numbers.</li>
        </ul>
        <p>
          Your work stays yours. When you add it, you let Newfound store it and
          show it to people here. This permission ends when you remove the work.
        </p>
        <p>
          We can hide a work or a page that breaks these rules. A person makes
          that decision. A report alone does not hide anything.
        </p>

        <h2>Payments</h2>
        <p>{status.line}</p>

        <h2 id="gifts">Gifts</h2>
        <p>
          You can give a gift to a creator from their page, or from their gift
          link at <a href="/gift">/gift</a>. A creator can share one gift link
          with their fans.
        </p>
        <p>
          A fan can send a cash gift from ₦500, or gift one of the creator's
          works with a name, a greeting and a link to share. Card and Naira
          gifts are charged through Whop, from $1 to $66.66, with the price
          shown in your local currency at checkout. Paystack Naira stays in test
          mode.
        </p>
        <p>
          The fan pays Newfound's {GIFT_SHARE.newfound}% fee and the payment
          fee. The creator keeps {GIFT_SHARE.creator}% of the gift.
        </p>
        <p>
          Newfound also asks at a few real moments, such as after you finish
          three works by one creator in a week. These suggestions follow hard
          limits:
        </p>
        <ul>
          <li>At most two suggestions a week.</li>
          <li>Never more than one a day.</li>
          <li>No suggestions from 22:00 to 07:00 on your device.</li>
          <li>
            No suggestions for 72 hours after you give a gift, and none for that
            creator for 14 days.
          </li>
          <li>Premium listeners are never asked.</li>
          <li>You can turn suggestions off in Account at any time.</li>
        </ul>
        <p>
          Your name shows on a creator's gift wall only if you choose to show
          it. Amounts are never shown on a gift wall.
        </p>
        <p>
          A gift is a payment to a creator. It is not a charity donation and it
          does not buy a share of the work.
        </p>

        <h2>What we save</h2>
        <ul>
          <li>
            Your name, email address and picture from your Google account.
          </li>
          <li>Your likes and the interests that you choose.</li>
          <li>
            The creators that we show you, and the works that you open, play and
            finish.
          </li>
          <li>Your creator page and the files that you add.</li>
          <li>The reports that you send, and if you want a membership.</li>
          <li>
            Your payments: the amount, the date, who the gift was for, and the
            name and greeting that you write. We do not see your card number.
          </li>
          <li>
            The name you choose to show next to a gift, and the thank-you note a
            creator writes.
          </li>
          <li>
            The fan page tag on a gift link, if the link has one, so a creator
            can see where a gift came from.
          </li>
        </ul>
        <p>
          We use this to sign you in, to choose what you see, and to count how
          many people found a creator. Creators see a number. They do not see
          who you are, unless you choose to show your name next to a gift. We do
          not show outside advertisements, and we do not sell this data.
        </p>

        <h2>Who keeps it for us</h2>
        <ul>
          <li>Google and Clerk sign you in. Clerk uses cookies for this.</li>
          <li>Convex stores the data and the files.</li>
          <li>Vercel sends the site to your browser.</li>
          <li>
            Paystack takes naira payments. It gets your email address and your
            card details.
          </li>
          <li>
            Whop takes card gift payments in US dollars. It gets your email
            address and your card details. Newfound never sees your card number.
          </li>
        </ul>
        <p>These companies can keep data outside your country.</p>

        <h2>Your control</h2>
        <ul>
          <li>
            <a href="/account">Delete your account</a>. This deletes your data,
            your page and your files, and stops your membership. We keep the
            amounts and dates of payments, without your name.
          </li>
          <li>
            <a href="/removal">Ask us to remove something</a>. You do not need
            an account. Use the same form for a question about your data.
          </li>
        </ul>
      </article>
    </PageFrame>
  )
}
