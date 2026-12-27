import { useEffect, useRef, useState } from 'react'
import { useAuth, useSignIn } from '@clerk/tanstack-react-start'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { errorText } from '#/shell/errors'
import { ListedVideos } from './ListedVideos'

const FIELD: Record<string, string> = {
  music: 'Music',
  photography: 'Photography',
  illustration: 'Illustration',
  fashion: 'Fashion',
  painting: 'Painting',
  dance: 'Dance',
  sculpture: 'Sculpture',
  'spoken-word': 'Spoken word',
  drawing: 'Drawing',
  film: 'Film',
  other: 'Art',
}

export function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const letters = parts.slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '')
  return letters.join('') || 'N'
}

function linkLabel(url: string) {
  let host = ''
  try {
    host = new URL(url).hostname.toLowerCase().replace(/^www\./, '')
  } catch {
    return 'Open profile'
  }
  if (host.includes('youtube.com') || host.includes('youtu.be'))
    return 'Listen on YouTube'
  if (host.includes('audiomack.com')) return 'Listen on Audiomack'
  if (host.includes('spotify.com')) return 'Listen on Spotify'
  if (host.includes('soundcloud.com')) return 'Listen on SoundCloud'
  if (host.includes('music.apple.com')) return 'Listen on Apple Music'
  if (host.includes('boomplay.com')) return 'Listen on Boomplay'
  if (host.includes('instagram.com')) return 'Follow on Instagram'
  if (host.includes('tiktok.com')) return 'Follow on TikTok'
  if (host === 'x.com' || host.includes('twitter.com')) return 'Follow on X'
  if (host.includes('wikipedia.org')) return 'Read on Wikipedia'
  if (host.includes('facebook.com')) return 'Open on Facebook'
  return `Open ${host}`
}

export function ListedPage({
  listedId,
  claimWanted,
}: {
  listedId: string
  claimWanted: boolean
}) {
  const page = useQuery(api.listed.get, { id: listedId })
  const claimState = useQuery(api.listed.claimStatus, { listedId })
  const claim = useMutation(api.listed.claim)
  const requestRemoval = useMutation(api.listed.requestRemoval)
  const { isSignedIn } = useAuth()
  const { signIn, fetchStatus } = useSignIn()
  const [sent, setSent] = useState(false)
  const [removed, setRemoved] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const autoRef = useRef(false)
  const signing = fetchStatus === 'fetching'

  const sendClaim = async () => {
    setError('')
    try {
      await claim({ listedId })
      setSent(true)
    } catch (caught) {
      setError(errorText(caught))
    }
  }

  useEffect(() => {
    if (
      !claimWanted ||
      !isSignedIn ||
      autoRef.current ||
      claimState !== false
    ) {
      return
    }
    autoRef.current = true
    queueMicrotask(() => {
      claim({ listedId }).then(
        () => setSent(true),
        (caught: unknown) => setError(errorText(caught)),
      )
    })
  }, [claim, claimState, claimWanted, isSignedIn, listedId])

  const startClaim = async () => {
    setError('')
    if (isSignedIn) {
      await sendClaim()
      return
    }
    if (signing || busy) return
    setBusy(true)
    const back = `/listed/${encodeURIComponent(listedId)}?claim=1`
    try {
      const { error: signInError } = await signIn.sso({
        strategy: 'oauth_google',
        redirectUrl: `/listed/${encodeURIComponent(listedId)}`,
        redirectCallbackUrl: `/sso-callback?redirect=${encodeURIComponent(back)}`,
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

  const removePage = async () => {
    setError('')
    try {
      await requestRemoval({ listedId })
      setRemoved(true)
    } catch (caught) {
      setError(errorText(caught))
    }
  }

  if (removed) {
    return (
      <div className="listed-shell">
        <header className="listed-top glass">
          <a className="landing-brand" href="/">
            <span className="mark" aria-hidden="true" />
            <span className="word">Newfound</span>
          </a>
        </header>
        <main className="listed-main">
          <section className="listed-card glass">
            <h1>This page was removed</h1>
            <p className="listed-lead">The page is hidden from Newfound now.</p>
            <a className="main-action" href="/">
              Open Newfound
            </a>
          </section>
        </main>
      </div>
    )
  }

  if (page === undefined) {
    return <div className="loading-screen">Loading…</div>
  }

  if (page === null) {
    return (
      <div className="listed-shell">
        <header className="listed-top glass">
          <a className="landing-brand" href="/">
            <span className="mark" aria-hidden="true" />
            <span className="word">Newfound</span>
          </a>
        </header>
        <main className="listed-main">
          <section className="listed-card glass">
            <h1>This page is not here</h1>
            <p className="listed-lead">
              It may have been removed by the creator or by Newfound.
            </p>
            <a className="main-action" href="/">
              Open Newfound
            </a>
          </section>
        </main>
      </div>
    )
  }

  const links = [page.profileUrl, ...page.otherUrls].filter(
    (url, index, all) => url && all.indexOf(url) === index,
  )
  const meta = [
    page.subGenre,
    FIELD[page.artForm] ?? page.artForm,
    [page.city, page.country].filter(Boolean).join(', '),
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <div className="listed-shell">
      <header className="listed-top glass">
        <a className="landing-brand" href="/">
          <span className="mark" aria-hidden="true" />
          <span className="word">Newfound</span>
        </a>
        <a className="listed-open" href="/">
          Open Newfound
        </a>
      </header>
      <main className="listed-main">
        <article className="listed-card glass">
          <div className="listed-mark" aria-hidden="true">
            {initialsOf(page.name)}
          </div>
          <p className="listed-status">Not on Newfound yet</p>
          <h1>{page.name}</h1>
          <p className="listed-meta">{meta}</p>
          <p className="listed-why">{page.why}</p>
          <div className="listed-links">
            {links.map((url) => (
              <a
                className="main-action listed-link"
                key={url}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {linkLabel(url)}
              </a>
            ))}
          </div>
          <ListedVideos
            listedId={page.id}
            initialVideos={page.videos}
            fetchedAt={page.videosFetchedAt}
          />
          <div className="listed-claim">
            {sent || claimState ? (
              <p className="listed-claim-sent">
                Claim request sent. Newfound will check this page and contact
                you.
              </p>
            ) : (
              <button
                className="plain"
                type="button"
                disabled={signing || busy}
                onClick={() => void startClaim()}
              >
                {signing || busy
                  ? 'Opening Google…'
                  : 'Is this you? Claim this page'}
              </button>
            )}
            <p className="listed-claim-note">
              A claim request goes to the Newfound team. This page stays a link
              out page until Newfound approves it.
            </p>
          </div>
          {error ? <p className="form-error">{error}</p> : null}
          <div className="listed-remove">
            <button
              className="plain"
              type="button"
              onClick={() => void removePage()}
            >
              Remove my page
            </button>
            <span>Hides this page at once. No account is needed.</span>
          </div>
        </article>
      </main>
    </div>
  )
}
