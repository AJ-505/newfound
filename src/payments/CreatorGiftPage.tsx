import { useState } from 'react'
import { useAuth, useSignIn } from '@clerk/tanstack-react-start'
import { useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { cleanReferrer } from '../../convex/giftRules'
import { FORM, GIFT_HOME } from '#/gifts/copy'
import { GiftWall } from '#/gifts/GiftWall'
import { giftStatus } from '#/gifts/status'
import { errorText } from '#/shell/errors'
import { PublicHeader } from '#/shell/PublicHeader'
import { GiftLinkShare } from '#/share/GiftLinkShare'
import { initialsOf } from '#/share/initials'
import { GiftCheckout } from './GiftCheckout'

function NotOpen() {
  return (
    <div className="listed-shell gift-shell">
      <PublicHeader>
        <a className="listed-open" href="/gift">
          {GIFT_HOME.back}
        </a>
      </PublicHeader>
      <main className="listed-main gift-main">
        <section className="listed-card glass gift-intro">
          <h1>{GIFT_HOME.notOpen}</h1>
          <p className="listed-lead">{GIFT_HOME.notOpenLead}</p>
          <a className="main-action" href="/gift">
            {GIFT_HOME.back}
          </a>
        </section>
      </main>
    </div>
  )
}

export function CreatorGiftPage({
  creatorId,
  referrer,
}: {
  creatorId: string
  referrer?: string
}) {
  const gift = useQuery(api.payments.giftCreator, { creatorId })
  const options = useQuery(api.payments.giftOptions)
  const { isSignedIn } = useAuth()
  const { signIn, fetchStatus } = useSignIn()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const ref = cleanReferrer(referrer)
  const signing = fetchStatus === 'fetching' || busy

  const startSignIn = async () => {
    if (signing) return
    setBusy(true)
    setError('')
    const target = `/gift/to/${encodeURIComponent(creatorId)}${
      ref ? `?ref=${encodeURIComponent(ref)}` : ''
    }`
    try {
      const { error: signInError } = await signIn.sso({
        strategy: 'oauth_google',
        redirectUrl: target,
        redirectCallbackUrl: `/sso-callback?redirect=${encodeURIComponent(target)}`,
      })
      if (signInError) {
        setError(
          signInError instanceof Error
            ? signInError.message
            : String(signInError),
        )
      }
    } catch (caught) {
      setError(errorText(caught))
    } finally {
      setBusy(false)
    }
  }

  if (gift === undefined) {
    return <div className="loading-screen">Loading…</div>
  }
  if (gift === null) return <NotOpen />
  const open =
    options !== undefined &&
    (options.paystack !== null || options.whop !== null)
  const status = giftStatus(options)

  return (
    <div className="listed-shell gift-shell">
      <PublicHeader>
        <a className="listed-open" href="/gift">
          {GIFT_HOME.back}
        </a>
      </PublicHeader>
      <main className="listed-main gift-main">
        <article className="listed-card glass gift-profile">
          <div className="gift-profile-head">
            <div className="listed-mark" aria-hidden="true">
              {initialsOf(gift.name)}
            </div>
            <div>
              <p className="studio-kicker">{GIFT_HOME.pageKicker}</p>
              <h1>{gift.name}</h1>
              <p className="listed-meta">
                {[gift.genre, gift.place].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>
          <p className="listed-lead">{GIFT_HOME.pageLead(gift.name)}</p>
          {options ? <p className="form-note">{status.line}</p> : null}
          {gift.thanksNote ? (
            <p className="gift-wall-note">
              {GIFT_HOME.thanks(gift.name)}: {gift.thanksNote}
            </p>
          ) : null}
          <div className="gift-flow">
            {options === undefined ? (
              <p className="studio-lead">Loading…</p>
            ) : !open ? (
              <p className="test-note">{GIFT_HOME.closedGift}</p>
            ) : isSignedIn ? (
              <section
                className="gift-form-panel"
                aria-label={FORM.ctaHeading(gift.name)}
              >
                <GiftCheckout creator={gift} referrer={ref} options={options} />
              </section>
            ) : (
              <div className="gift-signin">
                <p className="studio-lead">{GIFT_HOME.signInLead(gift.name)}</p>
                <button
                  className="main-action"
                  type="button"
                  disabled={signing}
                  onClick={() => void startSignIn()}
                >
                  {signing ? GIFT_HOME.signingIn : GIFT_HOME.signIn}
                </button>
              </div>
            )}
            {error ? <p className="form-error">{error}</p> : null}
          </div>
          <GiftLinkShare
            creatorId={gift.id}
            creatorName={gift.name}
            variant="page"
          />
        </article>
        {open ? (
          <GiftWall
            key={gift.id}
            creator={{
              id: gift.id,
              name: gift.name,
              thanksNote: gift.thanksNote,
            }}
          />
        ) : null}
      </main>
    </div>
  )
}
