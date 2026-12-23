import type { ReactNode } from 'react'
import { Authenticated, AuthLoading, Unauthenticated } from 'convex/react'
import { LoginScreen } from './LoginScreen'

export function AuthGate({ children }: { children: ReactNode }) {
  return (
    <>
      <AuthLoading>
        <div className="loading-screen">Loading…</div>
      </AuthLoading>
      <Unauthenticated>
        <LoginScreen />
      </Unauthenticated>
      <Authenticated>{children}</Authenticated>
    </>
  )
}
