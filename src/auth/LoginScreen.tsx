import { useState } from 'react'
import { useRouter } from '@tanstack/react-router'
import { useSignIn } from '@clerk/tanstack-react-start'
import { isClerkAPIResponseError } from '@clerk/tanstack-react-start/errors'

export function LoginScreen() {
  const router = useRouter()
  const { signIn, fetchStatus } = useSignIn()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const loading = fetchStatus === 'fetching'

  const google = async () => {
    if (loading || busy) return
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

  return (
    <div className="login">
      <div className="login-card glass">
        <div className="login-brand">
          <span className="mark" aria-hidden="true" />
          <span className="word">Newfound</span>
        </div>
        <h1>Find African creators before everyone else does.</h1>
        <p>
          Sign in to save the work you like and get recommendations that learn
          from what you play and look at.
        </p>
        <button
          className="main-action"
          type="button"
          disabled={busy || loading}
          onClick={google}
        >
          {busy
            ? 'Redirecting…'
            : loading
              ? 'Setting things up…'
              : 'Continue with Google'}
        </button>
        <div id="clerk-captcha" />
        {error ? <p className="login-error">{error}</p> : null}
        <p className="login-note">
          Sample creators are invented examples. Listening and looking stay
          free. When you continue, you agree to the{' '}
          <a href="/rules">rules and privacy notice</a>.
        </p>
      </div>
    </div>
  )
}
