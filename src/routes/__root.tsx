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
import { PlayerProvider } from '#/player/PlayerProvider'
import { defaultCard, shareHead } from '#/share/meta'
import symbols from '#/shell/symbols.html?raw'
import appCss from '#/styles/app.css?url'
import extraCss from '#/styles/extra.css?url'
import landingCss from '#/styles/landing.css?url'
import type { ConvexReactClient } from 'convex/react'

const PUBLIC_PATHS = new Set(['/sso-callback', '/rules', '/removal', '/gift'])

interface RouterContext {
  convexClient: ConvexReactClient
}

export const Route = createRootRouteWithContext<RouterContext>()({
  head: () => {
    const shared = shareHead(defaultCard())
    return {
      meta: [
        { charSet: 'utf-8' },
        {
          name: 'viewport',
          content: 'width=device-width, initial-scale=1, viewport-fit=cover',
        },
        ...shared.meta,
        { name: 'robots', content: 'noindex, nofollow' },
        { name: 'application-name', content: 'Newfound' },
        { name: 'apple-mobile-web-app-title', content: 'Newfound' },
        { name: 'theme-color', content: '#09090b' },
      ],
      links: [
        { rel: 'stylesheet', href: appCss },
        { rel: 'stylesheet', href: extraCss },
        {
          rel: 'preload',
          href: '/fonts/bricolage-grotesque.woff2',
          as: 'font',
          type: 'font/woff2',
          crossOrigin: 'anonymous',
        },
        { rel: 'stylesheet', href: landingCss },
        { rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
        {
          rel: 'icon',
          type: 'image/png',
          sizes: '192x192',
          href: '/icon-192.png',
        },
        {
          rel: 'icon',
          type: 'image/png',
          sizes: '512x512',
          href: '/icon-512.png',
        },
        {
          rel: 'icon',
          type: 'image/svg+xml',
          href: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Ccircle cx='16' cy='16' r='14' fill='%23e2c588'/%3E%3Ccircle cx='16' cy='16' r='5' fill='%2309090b'/%3E%3C/svg%3E",
        },
      ],
    }
  },
  shellComponent: RootDocument,
  component: RootComponent,
})

function RootComponent() {
  const { convexClient } = Route.useRouteContext()
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  const isPublic =
    PUBLIC_PATHS.has(pathname.replace(/\/$/, '')) ||
    pathname.startsWith('/gift/') ||
    pathname.startsWith('/listed/')
  return (
    <ClerkProvider prefetchUI={false}>
      <ConvexProviderWithClerk client={convexClient} useAuth={useAuth}>
        {isPublic ? (
          <Outlet />
        ) : (
          <AuthGate>
            <PlayerProvider>
              <Outlet />
            </PlayerProvider>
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
