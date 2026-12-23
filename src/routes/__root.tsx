import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRouteWithContext,
  useRouterState,
} from '@tanstack/react-router'
import { ClerkProvider, useAuth } from '@clerk/tanstack-react-start'
import { ConvexProviderWithClerk } from 'convex/react-clerk'
import { AuthGate } from '#/auth'
import symbols from '#/shell/symbols.html?raw'
import appCss from '#/styles/app.css?url'
import extraCss from '#/styles/extra.css?url'
import type { ConvexReactClient } from 'convex/react'

interface RouterContext {
  convexClient: ConvexReactClient
}

export const Route = createRootRouteWithContext<RouterContext>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1, viewport-fit=cover',
      },
      { title: 'Newfound' },
      { name: 'robots', content: 'noindex, nofollow' },
      { name: 'application-name', content: 'Newfound' },
      { name: 'apple-mobile-web-app-title', content: 'Newfound' },
      {
        name: 'description',
        content: 'Newfound. Find African creators before everyone else does.',
      },
      { property: 'og:title', content: 'Newfound' },
      { property: 'og:site_name', content: 'Newfound' },
      { name: 'theme-color', content: '#09090b' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'stylesheet', href: extraCss },
    ],
  }),
  shellComponent: RootDocument,
  component: RootComponent,
})

function RootComponent() {
  const { convexClient } = Route.useRouteContext()
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  const isPublic = pathname === '/sso-callback'
  return (
    <ClerkProvider>
      <ConvexProviderWithClerk client={convexClient} useAuth={useAuth}>
        {isPublic ? (
          <Outlet />
        ) : (
          <AuthGate>
            <Outlet />
          </AuthGate>
        )}
      </ConvexProviderWithClerk>
    </ClerkProvider>
  )
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <svg
          width="0"
          height="0"
          style={{ position: 'absolute' }}
          aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: symbols }}
        />
        <div className="ambient" />
        {children}
        <Scripts />
      </body>
    </html>
  )
}
