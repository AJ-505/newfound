import { createFileRoute } from '@tanstack/react-router'
import { AuthenticateWithRedirectCallback } from '@clerk/tanstack-react-start'

function readRedirect(search: Record<string, unknown>) {
  const value = search.redirect
  if (typeof value !== 'string' || value.length > 2048) return undefined
  if (!value.startsWith('/') || value.startsWith('//')) return undefined
  if (value.startsWith('/\\')) return undefined
  return value
}

export const Route = createFileRoute('/sso-callback')({
  validateSearch: (search: Record<string, unknown>) => ({
    redirect: readRedirect(search),
  }),
  component: SsoCallback,
})

function SsoCallback() {
  const search = Route.useSearch()
  return (
    <>
      <AuthenticateWithRedirectCallback
        signInForceRedirectUrl={search.redirect ?? '/'}
      />
      <div className="loading-screen">Signing you in…</div>
    </>
  )
}
