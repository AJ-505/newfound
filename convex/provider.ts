import { ConvexError } from 'convex/values'
import { callPaystack, textField } from './paystack'
import type { Kobo } from './money'

export interface CheckoutRequest {
  reference: string
  amount: Kobo
  email: string
  plan?: string
}

const RETURN_URL = 'https://newfound-app.vercel.app/paid'

export async function checkoutUrl(request: CheckoutRequest): Promise<string> {
  const data = await callPaystack('/transaction/initialize', {
    email: request.email,
    amount: String(request.amount),
    currency: 'NGN',
    reference: request.reference,
    callback_url: RETURN_URL,
    ...(request.plan ? { plan: request.plan, channels: ['card'] } : {}),
  })
  const url = textField(data, 'authorization_url')
  if (!url) throw new ConvexError('Paystack did not open. Try again.')
  return url
}
