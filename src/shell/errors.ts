import { ConvexError } from 'convex/values'

export function errorText(error: unknown) {
  if (error instanceof ConvexError) return String(error.data)
  if (error instanceof Error && !error.message.includes('Server Error')) {
    return error.message
  }
  return 'Something went wrong. Try again.'
}
