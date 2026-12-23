import { createRouter as createTanStackRouter } from '@tanstack/react-router'
import { ConvexProvider, ConvexReactClient } from 'convex/react'
import { routeTree } from './routeTree.gen'

const convexUrl = import.meta.env.VITE_CONVEX_URL as string
if (!convexUrl) {
  console.error('missing VITE_CONVEX_URL')
}
const convexClient = new ConvexReactClient(convexUrl)

export function getRouter() {
  return createTanStackRouter({
    routeTree,
    context: { convexClient },
    scrollRestoration: true,
    defaultPreload: 'intent',
    defaultPreloadStaleTime: 0,
    Wrap: ({ children }) => (
      <ConvexProvider client={convexClient}>{children}</ConvexProvider>
    ),
  })
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
