import { auth, clerkClient } from '@clerk/tanstack-react-start/server'
import { createServerFn } from '@tanstack/react-start'

export const removeSignIn = createServerFn({ method: 'POST' }).handler(
  async () => {
    const { userId } = await auth()
    if (!userId) throw new Error('Sign in required')
    await clerkClient().users.deleteUser(userId)
    return { removed: true }
  },
)
