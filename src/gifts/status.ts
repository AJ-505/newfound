export interface GiftOptionsView {
  paystack: 'test' | 'live' | null
  whop: { mode: 'test' | 'live'; minCents: string; maxCents: string } | null
}

export function giftStatus(options: GiftOptionsView | null | undefined) {
  const paystack = options?.paystack ?? null
  const whopMode = options?.whop?.mode ?? null
  const liveWhop = whopMode === 'live'
  const livePaystack = paystack === 'live'
  const testWhop = whopMode === 'test'
  const testPaystack = paystack === 'test'
  const live = liveWhop || livePaystack
  const test = testWhop || testPaystack
  let line = 'Payments are in test mode now. No real money moves.'
  if (!options) {
    line = 'Payments are in test mode now. No real money moves.'
  } else if (liveWhop && livePaystack) {
    line = 'Gift payments are live through Whop and Paystack.'
  } else if (liveWhop && testPaystack) {
    line =
      'Card gifts are live through Whop. Naira payments on Paystack are in test mode.'
  } else if (liveWhop) {
    line = 'Card gifts are live through Whop. Paystack is not open yet.'
  } else if (livePaystack && testWhop) {
    line =
      'Naira payments on Paystack are live. Whop sandbox gifts are in test mode.'
  } else if (livePaystack) {
    line = 'Payments are live through Paystack.'
  } else if (test) {
    line = 'Payments are in test mode now. No real money moves.'
  } else {
    line = 'Gifts are not open yet.'
  }
  return {
    live,
    test,
    open: live || test,
    liveWhop,
    livePaystack,
    testWhop,
    testPaystack,
    line,
  }
}
