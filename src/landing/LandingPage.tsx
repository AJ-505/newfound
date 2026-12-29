import { useState } from 'react'
import { useRouter } from '@tanstack/react-router'
import { useSignIn } from '@clerk/tanstack-react-start'
import { isClerkAPIResponseError } from '@clerk/tanstack-react-start/errors'
import { useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { PREMIUM_MONTHLY, PREMIUM_YEARLY, showNaira } from '../../convex/money'
import { SAMPLE_CREATORS } from '#/catalogue/catalogue'
import { GIFT_PITCH, GIFT_SHARE } from '#/gifts/copy'
import { giftStatus } from '#/gifts/status'
import {
  FOUNDING_CARD_NOTE,
  FOUNDING_PRICE_TEXT,
  WHOP_FOUNDING_URL,
} from '#/share/links'

interface ShownWork {
  id: string
  title: string
  image: string
  focus: string
  width: number
  height: number
  tone: string
  name: string
  place: string
  field: string
}

const FIELD: Record<string, string> = {
  music: 'Music',
  drawings: 'Drawings',
  paintings: 'Paintings',
  photography: 'Photography',
  film: 'Film',
  fashion: 'Fashion',
}

const WORKS: ShownWork[] = SAMPLE_CREATORS.flatMap((creator) =>
  creator.works.flatMap((work) =>
    work.image
      ? [
          {
            id: work.id,
            title: work.title,
            image: work.image,
            focus: work.focus,
            width: work.width,
            height: work.height,
            tone: work.tone,
            name: creator.name,
            place: creator.place,
            field: FIELD[creator.medium] ?? creator.medium,
          },
        ]
      : [],
  ),
)

const BY_ID = new Map(WORKS.map((work) => [work.id, work]))

function pick(ids: readonly string[]) {
  return ids.flatMap((id) => {
    const work = BY_ID.get(id)
    return work ? [work] : []
  })
}

const HERO = {
  a: pick(['tamunoemi-1', 'achieng-1']),
  b: pick(['simisola-1', 'nkiru-1']),
  c: pick(['idara-1', 'folarin-1']),
}

const STRIP = pick([
  'damilola-1',
  'nkiru-1',
  'hadiza-1',
  'efe-1',
  'mbali-1',
  'adjoa-1',
  'wairimu-1',
  'terna-1',
  'bolaji-1',
  'bukar-1',
  'mamekhady-1',
  'morenike-1',
])

function Arrow() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path
        d="M4 10h11M11 5l5 5-5 5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function Check() {
  return (
    <span className="landing-check" aria-hidden="true">
      <svg viewBox="0 0 12 12">
        <path
          d="M2.2 6.3l2.4 2.4 5.2-5.3"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}

function Tile({
  work,
  shape,
  eager = false,
}: {
  work: ShownWork
  shape: 'tall' | 'wide' | 'square'
  eager?: boolean
}) {
  return (
    <figure
      className={`landing-tile landing-tile-${shape}`}
      style={{ background: work.tone }}
    >
      <img
        src={work.image}
        alt=""
        width={work.width}
        height={work.height}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={eager ? 'high' : 'auto'}
        style={{ objectPosition: work.focus }}
      />
    </figure>
  )
}

function WorkCard({ work }: { work: ShownWork }) {
  return (
    <article className="landing-card">
      <div className="landing-card-frame" style={{ background: work.tone }}>
        <img
          src={work.image}
          alt=""
          width={work.width}
          height={work.height}
          loading="lazy"
          decoding="async"
          style={{ objectPosition: work.focus }}
        />
        <span className="landing-card-field">{work.field}</span>
      </div>
      <p className="landing-card-title">{work.title}</p>
      <p className="landing-card-name">
        {work.name} <span>· {work.place}</span>
      </p>
    </article>
  )
}

export function LandingPage() {
  const router = useRouter()
  const options = useQuery(api.payments.giftOptions)
  const status = giftStatus(options)
  const { signIn, fetchStatus } = useSignIn()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const signingIn = busy || fetchStatus === 'fetching'

  const start = async () => {
    if (signingIn) return
    setBusy(true)
    setError('')
    const here = router.state.location.href
    const callback =
      here === '/'
        ? '/sso-callback'
        : `/sso-callback?redirect=${encodeURIComponent(here)}`
    try {
      const { error: signInError } = await signIn.sso({
        strategy: 'oauth_google',
        redirectUrl: '/',
        redirectCallbackUrl: callback,
      })
      if (signInError) {
        const hasActiveSession =
          isClerkAPIResponseError(signInError) &&
          signInError.errors.some((item) => item.code === 'session_exists')
        if (hasActiveSession) {
          window.location.reload()
          return
        }
        setError(
          signInError instanceof Error
            ? signInError.message
            : String(signInError),
        )
      }
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Could not start Google sign-in.',
      )
    } finally {
      setBusy(false)
    }
  }

  const listenLabel = signingIn ? 'Opening Google…' : 'Start listening free'

  return (
    <div className="landing">
      <header className="landing-nav glass">
        <a className="landing-brand" href="#top" aria-label="Newfound home">
          <span className="mark" aria-hidden="true" />
          <span className="word">Newfound</span>
        </a>
        <nav className="landing-links" aria-label="Page">
          <a href="#gifts">Gifts</a>
          <a href="#sound">Fresh</a>
          <a href="#how">How it works</a>
          <a href="#creators">For creators</a>
          <a href="#premium">Premium</a>
        </nav>
        <div className="landing-nav-actions">
          <button
            className="landing-login"
            type="button"
            onClick={() => void start()}
            disabled={signingIn}
          >
            Log in
          </button>
          <button
            className="landing-nav-cta"
            type="button"
            onClick={() => void start()}
            disabled={signingIn}
          >
            {signingIn ? 'Opening…' : 'Start free'}
          </button>
        </div>
      </header>

      <main className="landing-main" id="top">
        <section className="landing-hero" aria-labelledby="landing-title">
          <div className="landing-hero-copy">
            <h1 className="landing-title" id="landing-title">
              <span>Hear them</span>
              <span className="landing-title-gold">first.</span>
            </h1>
            <p className="landing-promise">
              <strong>The home of new African music and art.</strong> Hear new
              music, see new drawings, paintings, photography, film and fashion.
              Streaming free. Send a cash gift or gift a work to the creator you
              love.
            </p>
            <div className="landing-actions">
              <a className="main-action landing-primary" href="/gift">
                {GIFT_PITCH.ctaFan}
                <Arrow />
              </a>
              <button
                className="landing-secondary"
                type="button"
                onClick={() => void start()}
                disabled={signingIn}
              >
                {listenLabel}
              </button>
            </div>
            <p className="landing-hero-upload">
              <a href="/studio">I make art: upload your work</a>
            </p>
            <p className="landing-proof">
              Every new creator meets 100 real listeners first. Nobody can pay
              to move up.
            </p>
            <ul className="landing-chips" aria-label="Good to know">
              <li>Free to listen, short ads from Newfound</li>
              <li>Premium: {showNaira(PREMIUM_MONTHLY)} a month, no ads</li>
              <li>Cash gifts and gifts of a work</li>
              <li>No paid places</li>
            </ul>
          </div>

          <div className="landing-collage" aria-label="Sample works">
            <div className="landing-col landing-col-a">
              {HERO.a.map((work, index) => (
                <Tile
                  key={work.id}
                  work={work}
                  shape={index === 0 ? 'tall' : 'square'}
                  eager={index === 0}
                />
              ))}
            </div>
            <div className="landing-col landing-col-b">
              {HERO.b.map((work, index) => (
                <Tile
                  key={work.id}
                  work={work}
                  shape={index === 0 ? 'wide' : 'tall'}
                />
              ))}
            </div>
            <div className="landing-col landing-col-c">
              {HERO.c.map((work, index) => (
                <Tile
                  key={work.id}
                  work={work}
                  shape={index === 0 ? 'tall' : 'wide'}
                />
              ))}
            </div>
            <div className="landing-collage-badge glass">
              <span className="landing-badge-number">100</span>
              <span>
                real listeners first,
                <br />
                for every new creator
              </span>
            </div>
          </div>
        </section>

        <section
          className="landing-wrap landing-gifts"
          id="gifts"
          aria-labelledby="gifts-title"
        >
          <div className="landing-head">
            <h2 className="landing-h2" id="gifts-title">
              {GIFT_PITCH.title}
            </h2>
            <p className="landing-lead">{GIFT_PITCH.lead}</p>
          </div>
          <div className="landing-gift-grid">
            <article className="landing-gift-card glass">
              <h3>{GIFT_PITCH.fanTitle}</h3>
              <p>{GIFT_PITCH.fanCash}</p>
              <p>{GIFT_PITCH.fanWork}</p>
            </article>
            <article className="landing-gift-card landing-gift-card-creator glass">
              <h3>{GIFT_PITCH.creatorTitle}</h3>
              <p>{GIFT_PITCH.creatorBody}</p>
              <p>
                You keep {GIFT_SHARE.creator}% of every gift. The fan pays
                Newfound's {GIFT_SHARE.newfound}% fee and the payment fee.
              </p>
            </article>
          </div>
          <div className="landing-actions landing-gift-actions">
            <a className="main-action landing-primary" href="/gift">
              {GIFT_PITCH.ctaFan}
              <Arrow />
            </a>
            <a className="landing-secondary" href="/studio">
              {GIFT_PITCH.ctaCreator}
              <Arrow />
            </a>
          </div>
          {options ? <p className="landing-small">{status.line}</p> : null}
        </section>

        <section
          className="landing-strip"
          id="sound"
          aria-labelledby="sound-title"
        >
          <div className="landing-wrap landing-strip-head">
            <div>
              <h2 className="landing-h2" id="sound-title">
                New work, before it is everywhere.
              </h2>
            </div>
            <p className="landing-strip-note">
              Sample works from the Discover catalogue.
            </p>
          </div>
          <div className="landing-marquee">
            <div className="landing-marquee-track">
              <div className="landing-marquee-half">
                {STRIP.map((work) => (
                  <WorkCard key={work.id} work={work} />
                ))}
              </div>
              <div className="landing-marquee-half" aria-hidden="true">
                {STRIP.map((work) => (
                  <WorkCard key={work.id} work={work} />
                ))}
              </div>
            </div>
          </div>
        </section>

        <section
          className="landing-wrap landing-pillars-section"
          aria-labelledby="promise-title"
        >
          <div className="landing-head">
            <h2 className="landing-h2" id="promise-title">
              Built for work you have not heard yet.
            </h2>
          </div>
          <div className="landing-pillars">
            <article className="landing-pillar">
              <p className="landing-figure">100</p>
              <h3>listeners first</h3>
              <p>
                Every new creator meets 100 real listeners before anyone else.
                Real finishes, repeats and likes decide what comes next.
              </p>
            </article>
            <article className="landing-pillar">
              <p className="landing-figure">0</p>
              <h3>bought places</h3>
              <p>
                Nobody can pay to move up. No label can buy a place in your
                feed. Only real listeners decide.
              </p>
            </article>
            <article className="landing-pillar">
              <p className="landing-figure">6</p>
              <h3>kinds of work</h3>
              <p>
                Music, drawings, paintings, photography, film and fashion in one
                home, with one player that keeps going while you look.
              </p>
            </article>
          </div>
        </section>

        <section
          className="landing-wrap landing-how"
          id="how"
          aria-labelledby="how-title"
        >
          <div className="landing-head">
            <h2 className="landing-h2" id="how-title">
              Two ways in.
              <br />
              <span className="landing-gold-text">One fair start.</span>
            </h2>
          </div>
          <div className="landing-how-grid">
            <article className="landing-panel glass">
              <h3>Find the next sound and name.</h3>
              <ol className="landing-steps">
                <li>
                  <span>01</span>
                  <div>
                    <h4>Sign in with Google.</h4>
                    <p>
                      One tap. We keep your likes and your taste on your
                      account.
                    </p>
                  </div>
                </li>
                <li>
                  <span>02</span>
                  <div>
                    <h4>Play, look and react.</h4>
                    <p>
                      Hear a song, finish a film, look at a painting, like what
                      you love.
                    </p>
                  </div>
                </li>
                <li>
                  <span>03</span>
                  <div>
                    <h4>The feed learns your taste.</h4>
                    <p>
                      Newfound shows more work like what you stayed for. The
                      more you react, the better it gets.
                    </p>
                  </div>
                </li>
              </ol>
              <button
                className="landing-text-cta"
                type="button"
                onClick={() => void start()}
                disabled={signingIn}
              >
                Start listening free
                <Arrow />
              </button>
            </article>

            <article
              className="landing-panel landing-panel-creator glass"
              id="creators"
            >
              <h3>Your first 100 listeners are waiting.</h3>
              <ol className="landing-steps">
                <li>
                  <span>01</span>
                  <div>
                    <h4>Make your page free.</h4>
                    <p>
                      Name, city, field and a short description. For creators 18
                      and older.
                    </p>
                  </div>
                </li>
                <li>
                  <span>02</span>
                  <div>
                    <h4>Upload your work.</h4>
                    <p>
                      Pictures to 8 MB, songs to 15 MB, films to 20 MB. You
                      confirm each work is yours.
                    </p>
                  </div>
                </li>
                <li>
                  <span>03</span>
                  <div>
                    <h4>Meet 100 real listeners.</h4>
                    <p>
                      Every new page starts there. Real finishes and repeats
                      move you on, and nobody can pay to skip ahead.
                    </p>
                  </div>
                </li>
                <li>
                  <span>04</span>
                  <div>
                    <h4>Share your gift link.</h4>
                    <p>
                      Copy your link in the studio. Fans can send a cash gift or
                      gift a work, and you keep {GIFT_SHARE.creator}% of the
                      gift. The fan pays Newfound's {GIFT_SHARE.newfound}% fee
                      and the payment fee.
                    </p>
                  </div>
                </li>
              </ol>
              <a
                className="landing-secondary landing-creator-cta"
                href="/studio"
              >
                Open your studio
                <Arrow />
              </a>
              <p className="landing-small">
                Free. You keep every right and can remove a work at any time.
              </p>
            </article>
          </div>
        </section>

        <section
          className="landing-wrap landing-premium"
          id="premium"
          aria-labelledby="premium-title"
        >
          <div className="landing-premium-copy">
            <h2 className="landing-h2" id="premium-title">
              Hear everything.
              <br />
              <span className="landing-gold-text">No ads.</span>
            </h2>
            <p className="landing-lead">
              Premium removes every ad, before and between songs and films.
              Listening and looking stay free for everyone else, with short ads
              from Newfound.
            </p>
            <ul className="landing-checks">
              <li>
                <Check />
                No ads, before or between songs and films.
              </li>
              <li>
                <Check />
                Cancel a monthly plan at any time.
              </li>
              <li>
                <Check />
                Monthly in naira through Paystack, or USD 7 once on Whop.
              </li>
              <li>
                <Check />A fee that helps keep Newfound open for new African
                work.
              </li>
            </ul>
            <div className="landing-actions">
              <button
                className="main-action landing-primary"
                type="button"
                onClick={() => void start()}
                disabled={signingIn}
              >
                {signingIn ? 'Opening Google…' : 'Go Premium'}
                <Arrow />
              </button>
              <span className="landing-small">
                Sign in with Google first. You pick a plan in your account.
              </span>
            </div>
          </div>

          <aside className="landing-offer glass" aria-label="Premium prices">
            <span className="landing-offer-glow" aria-hidden="true" />
            <p className="landing-offer-tag">Founding Premium</p>
            <p className="landing-offer-price">
              <span className="landing-price-main">USD 7</span>
            </p>
            <p className="landing-offer-save">{FOUNDING_PRICE_TEXT}</p>
            <a
              className="main-action landing-primary landing-founding"
              href={WHOP_FOUNDING_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              Get Founding Premium
              <Arrow />
            </a>
            <p className="landing-offer-note landing-card-note">
              {FOUNDING_CARD_NOTE}
            </p>
            <p className="landing-offer-save">
              Save {showNaira(PREMIUM_MONTHLY * 12n - PREMIUM_YEARLY)} against
              12 monthly payments.
            </p>
            <p className="landing-offer-deadline">
              <span className="landing-clock" aria-hidden="true" />
              Founding price ends 20 January 2027 at 18:00 Lagos time.
            </p>
            <div className="landing-offer-row">
              <div>
                <p className="landing-offer-label">Or monthly</p>
                <p className="landing-offer-monthly">
                  {showNaira(PREMIUM_MONTHLY)} <span>a month</span>
                </p>
              </div>
              <p className="landing-offer-note">No ads. Cancel at any time.</p>
            </div>
          </aside>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-wrap landing-footer-grid">
          <div className="landing-footer-brand">
            <a className="landing-brand" href="#top">
              <span className="mark" aria-hidden="true" />
              <span className="word">Newfound</span>
            </a>
            <p>New African music and art, found first. Hear them first.</p>
          </div>
          <div className="landing-footer-col">
            <p className="landing-footer-title">Explore</p>
            <a href="/gift">Send a gift</a>
            <a href="#sound">Fresh on Newfound</a>
            <a href="#how">How it works</a>
            <a href="#premium">Premium</a>
            <a href="/studio">Open your studio</a>
          </div>
          <div className="landing-footer-col">
            <p className="landing-footer-title">Help</p>
            <a href="/rules">Rules and privacy</a>
            <a href="/removal">Ask for a removal</a>
          </div>
        </div>
        <div className="landing-wrap landing-footer-base">
          <p>
            © 2026 Newfound. Sample works are marked sample. Real creators
            confirm that their work is theirs.
          </p>
          <p>Built for new work, not the same big names.</p>
        </div>
      </footer>

      {error ? (
        <p className="landing-error glass" role="alert">
          {error}
        </p>
      ) : null}
      <div id="clerk-captcha" />
    </div>
  )
}
