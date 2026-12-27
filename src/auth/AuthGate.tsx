import type { ReactNode } from 'react'
import { useClerk } from '@clerk/tanstack-react-start'
import { useRouterState } from '@tanstack/react-router'
import { Authenticated, AuthLoading, Unauthenticated } from 'convex/react'
import { LandingPage } from '#/landing/LandingPage'
import { LoginScreen } from './LoginScreen'

function SignInUnavailable() {
  return (
    <div className="login">
      <div className="login-card glass">
        <h1>Newfound could not start</h1>
        <p>Your connection may be slow. Check it, then try again.</p>
        <button
          className="main-action"
          type="button"
          onClick={() => window.location.reload()}
        >
          Try again
        </button>
      </div>
    </div>
  )
}

export function AuthGate({ children }: { children: ReactNode }) {
  const { status } = useClerk()
  const onHome = useRouterState({
    select: (state) => state.location.pathname === '/',
  })
  if (status === 'error') return <SignInUnavailable />
  return (
    <>
      <AuthLoading>
        <div className="loading-screen">Loading…</div>
      </AuthLoading>
      <Unauthenticated>
        {onHome ? <LandingPage /> : <LoginScreen />}
      </Unauthenticated>
      <Authenticated>{children}</Authenticated>
    </>
  )
}
