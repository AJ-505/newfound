import type { MomentId } from '../../convex/giftRules'
import { legacyGiftPercent, platformFeePercent } from '../../convex/money'

const NEWFOUND_PERCENT = platformFeePercent()
const CREATOR_PERCENT = 100
const LEGACY_NEWFOUND_PERCENT = legacyGiftPercent()
const LEGACY_CREATOR_PERCENT = 100 - LEGACY_NEWFOUND_PERCENT

export const GIFT_SHARE = {
  newfound: NEWFOUND_PERCENT,
  creator: CREATOR_PERCENT,
  legacyNewfound: LEGACY_NEWFOUND_PERCENT,
  legacyCreator: LEGACY_CREATOR_PERCENT,
}

const KICKERS: Record<MomentId, Record<number, string>> = {
  RITUAL: { 3: 'Three full listens', 6: 'Six full listens' },
  OBSESSION: { 4: 'Four full plays', 8: 'Eight full plays' },
  BINGE: { 3: 'Three works', 6: 'Six works' },
}

const BODIES: Record<MomentId, Record<number, string>> = {
  RITUAL: {
    3: 'Three full listens of {creator} this week. That is love. Mark the moment with a gift?',
    6: 'Six full listens of {creator} this week. You are all in. Mark the moment with a gift?',
  },
  OBSESSION: {
    4: 'Four full plays of {work} this week. That is love. Mark the moment with a gift to {creator}?',
    8: 'Eight full plays of {work} this week. That is devotion. Mark the moment with a gift to {creator}?',
  },
  BINGE: {
    3: 'You just finished three works by {creator}. You are deep in their world now. Mark the moment with a gift?',
    6: 'Six works by {creator} this week. You know their work well now. Mark the moment with a gift?',
  },
}

const PREMIUM_BODIES: Record<MomentId, Record<number, string>> = {
  RITUAL: {
    3: 'Thank you for supporting Newfound. Three full listens of {creator} this week. Mark the moment with a gift?',
    6: 'Thank you for supporting Newfound. Six full listens of {creator} this week. Mark the moment with a gift?',
  },
  OBSESSION: {
    4: 'Thank you for supporting Newfound. Four full plays of {work} this week. Mark the moment with a gift to {creator}?',
    8: 'Thank you for supporting Newfound. Eight full plays of {work} this week. Mark the moment with a gift to {creator}?',
  },
  BINGE: {
    3: 'Thank you for supporting Newfound. You just finished three works by {creator}. Mark the moment with a gift?',
    6: 'Thank you for supporting Newfound. Six works by {creator} this week. Mark the moment with a gift?',
  },
}

const PREMIUM_FALLBACK: Record<number, string> = {
  4: 'Thank you for supporting Newfound. Four full plays of {creator} this week. Mark the moment with a gift?',
  8: 'Thank you for supporting Newfound. Eight full plays of {creator} this week. Mark the moment with a gift?',
}

const OBSESSION_FALLBACK: Record<number, string> = {
  4: 'Four full plays of {creator} this week. That is love. Mark the moment with a gift?',
  8: 'Eight full plays of {creator} this week. That is devotion. Mark the moment with a gift?',
}

const fill = (text: string, creator: string, work: string) =>
  text.replaceAll('{creator}', creator).replaceAll('{work}', work)

export const CARD = {
  primary: 'Send a gift',
  secondary: 'Not now',
  menu: 'More options',
  menuQuiet: 'Quiet for 7 days',
  menuMute: 'Never ask for this creator',
  menuOptOut: "Don't ask again",
  footer: 'We ask at moments like this. Two a week at most.',
  footerLink: 'How this works',
  kickers: KICKERS,
  bodies: BODIES,
}

export const TOASTS = {
  quiet:
    'Quiet for 7 days. The Give a gift button still works on every creator page.',
  mute: 'We will not ask for this creator again. The Give a gift button still works.',
  optOut: 'Gift prompts are off. You can turn them back on in Account.',
}

export function cardKicker(moment: MomentId, step: number) {
  return KICKERS[moment]?.[step] ?? ''
}

export function cardBody(
  moment: MomentId,
  step: number,
  creatorName: string,
  workTitle: string,
  premium = false,
) {
  const creator = creatorName || 'this creator'
  if (moment === 'OBSESSION' && (!workTitle || workTitle === creatorName)) {
    const fallback = premium ? PREMIUM_FALLBACK : OBSESSION_FALLBACK
    return fill(fallback[step] ?? '', creator, workTitle)
  }
  const work = workTitle || creator
  const table = premium ? PREMIUM_BODIES : BODIES
  return fill(table[moment]?.[step] ?? '', creator, work)
}

export const FORM = {
  button: 'Give a gift',
  ctaKicker: 'Send a gift',
  ctaHeading: (creator: string) => `Send ${creator} a gift`,
  ctaLead:
    'Send a cash gift from ₦500, or gift one of their works with a greeting.',
  cashChoice: 'Cash gift',
  workChoice: 'Gift a work',
  tipLead: (creator: string) => `Say thank you to ${creator} with a gift.`,
  personalLead: (creator: string) =>
    `Pay for a work by ${creator} and send it with a greeting. You get a link to share.`,
  share: (creator: string) =>
    `Newfound's fee is ${NEWFOUND_PERCENT}% of each gift. The fan also pays the payment fee. ${creator} keeps ${CREATOR_PERCENT}% of the gift.`,
  giftBreakdown: (
    gift: string,
    platform: string,
    payment: string,
    total: string,
  ) =>
    `Gift ${gift}. Newfound fee ${platform}. Payment fee about ${payment}. Total ${total}.`,
  nameLabel: 'Show my name next to this gift',
  nameHelper: (creator: string) =>
    `Your name will show on ${creator}'s page. Leave it off to give as A supporter.`,
  nameFieldLabel: 'Name on the wall',
  namePlaceholder: 'First name is fine',
  providerLabel: 'How to pay',
  whopChoice: 'Whop card or Naira',
  whopTestChoice: 'Whop sandbox in USD',
  paystackChoice: (test: boolean) =>
    test ? 'Paystack naira in test mode' : 'Paystack naira',
  whopLead:
    'Whop shows the price in your local currency and takes cards, OPay and Nigerian bank transfer. Newfound never sees your card.',
  whopTestNote: 'Whop sandbox. No real money moves.',
  whopAmountLabel: 'Gift amount in US dollars',
  whopAmountHelper: (naira: string) => `Gift about ${naira} at ₦1,500 for $1.`,
  whopRange: (min: string, max: string) =>
    `Give from ${min} to ${max} on Whop.`,
  whopSubmit: (total: string) =>
    total ? `Pay ${total} with Whop` : 'Pay with Whop',
  whopBusy: 'Opening Whop…',
  paystackSubmit: (total: string) =>
    total ? `Pay ${total} with Paystack` : 'Pay with Paystack',
}

export const SHARE = {
  studioKicker: 'Your gift link',
  studioTitle: 'Get gifts from your fans',
  studioLead:
    'Share this link on your social pages and fan groups. Fans can send you a cash gift or gift one of your works.',
  pageKicker: 'Share the gift link',
  pageLead: (creator: string) =>
    `Share this link with friends who want to send ${creator} a gift.`,
  copy: 'Copy link',
  copied: 'Copied',
  copyFailed: 'Select the link and copy it',
  whatsapp: 'Share on WhatsApp',
  creatorMessage: (url: string) =>
    `Guys, if you want to send me a gift, use this link: ${url}`,
  fanMessage: (creator: string, url: string) =>
    `Send a gift to ${creator} on Newfound: ${url}`,
}

export const GIFT_HOME = {
  kicker: 'Gifts on Newfound',
  title: 'Send a gift to a creator you love.',
  lead: 'Send a cash gift from ₦500, or gift one of their works with a greeting and a shareable link. Creators share one gift link with their fans.',
  cashTitle: 'Cash gift',
  cashBody: 'Send money to a creator to say thank you for their work.',
  workTitle: 'Gift a work',
  workBody:
    'Pay for one work and send it with a name, a greeting and a private link.',
  creatorTitle: 'For creators',
  creatorBody: `Make your page, copy your gift link and share it with your fans. You keep ${CREATOR_PERCENT}% of every gift. The fan pays Newfound's ${NEWFOUND_PERCENT}% fee and the payment fee.`,
  chooseTitle: 'Choose a creator',
  choosePlaceholder: 'Search by name, place or style',
  chooseEmpty: 'No creator pages to gift yet.',
  chooseNoMatch: 'No creator matches that search.',
  creatorNote: 'Are you a creator? Open your studio to get your gift link.',
  openStudio: 'Get your gift link',
  openNewfound: 'Open Newfound',
  pageKicker: 'Send a gift',
  pageLead: (creator: string) =>
    `Send ${creator} a cash gift from ₦500, or gift one of their works with a greeting.`,
  signInLead: (creator: string) =>
    `Sign in with Google to send ${creator} a gift.`,
  signIn: 'Sign in with Google to continue',
  signingIn: 'Opening Google…',
  notOpen: 'This gift page is not open.',
  notOpenLead: 'The page may be closed, or the creator removed it.',
  back: 'Send a gift to another creator',
  closedGift: 'Gifts are not open yet. Check back soon.',
  thanks: (creator: string) => `From ${creator}`,
  liveNote:
    'Card and Naira gifts are charged through Whop. Newfound never sees your card.',
  testNote: 'Payments are in test mode now. No real money moves.',
}

export const GIFT_PITCH = {
  title: 'Send a gift to a creator you love.',
  lead: `Fans can send a cash gift or gift a work. Creators share one gift link with their fans, and keep ${CREATOR_PERCENT}% of each gift. The fan pays Newfound's ${NEWFOUND_PERCENT}% fee and the payment fee.`,
  fanTitle: 'For fans',
  fanCash: 'Cash gift: send from ₦500 to say thank you.',
  fanWork: 'Gift a work: pay for one work and send it with a greeting.',
  creatorTitle: 'For creators',
  creatorBody:
    'Open your studio, copy your gift link and share it with your fans.',
  ctaFan: 'Send a gift',
  ctaCreator: 'Get your gift link',
  liveNote:
    'Card and Naira gifts are live through Whop. Paystack stays in test mode.',
  testNote: 'Gifts are in test mode today. No real money moves yet.',
  closed: 'Gifts are not open yet.',
}

export const WALL = {
  header: (creator: string) => `Gifts for ${creator}`,
  count: (count: number) =>
    count === 1 ? '1 gift so far' : `${count} gifts so far`,
  note: (creator: string, note: string) => `From ${creator}: ${note}`,
  empty: 'No gifts yet. Be the first to give a gift.',
  first: (name: string | null) => `First to gift: ${name ?? 'A supporter'}`,
  row: (kind: 'tip' | 'personal', name: string | null) => {
    const who = name ?? 'A supporter'
    return kind === 'personal'
      ? `${who} sent a personal gift.`
      : `${who} gave a gift.`
  },
}

export const PAID = {
  words: (
    amount: string,
    creatorName: string,
    charged = amount,
    refunded: string | null = null,
  ) => {
    const base =
      charged === amount
        ? `You gave ${amount} to ${creatorName}.`
        : `You gave ${amount} to ${creatorName}. You paid ${charged} in total, including fees.`
    return refunded ? `${base} ${refunded} was returned to you.` : base
  },
  thanks: (creatorName: string, note: string) => `From ${creatorName}: ${note}`,
  another: 'Send another gift',
  tryAgain: 'Try again',
  creatorPage: (creatorName: string) => `See ${creatorName}'s page`,
  whopStarted:
    'Whop is confirming your payment. Wait a moment and press Check again. If you closed Whop, nothing was taken.',
  paystackRefunded: (amount: string) => `Paystack returned ${amount} to you.`,
  whopRefunded: (amount: string) => `Whop returned ${amount} to you.`,
  whopTestNote: 'Whop sandbox. No real money moves.',
}

export const SETTINGS = {
  heading: 'Gifts',
  switchLabel: (on: boolean) => `Gift prompts: ${on ? 'On' : 'Off'}`,
  helper:
    'At most two suggestions a week. Never for 72 hours after a gift. This setting is for this browser.',
  premiumHelper: 'Premium has no gift suggestions.',
  withdraw: 'Remove my name from gift walls',
  confirm:
    'Remove your name from all gift walls? Past gifts will show as A supporter. Your gifts stay.',
  confirmYes: 'Remove my name',
  confirmNo: 'Keep my name',
  done: 'Your name is off all gift walls.',
}

export const STUDIO = {
  noteLabel: 'Thank-you note for people who give',
  notePlaceholder: 'Thank you for backing my music.',
  noteHelper: 'This shows on your page and on the thank-you page after a gift.',
  ledgerHelper:
    'Only names that people chose to show appear here. Other gifts show as A supporter.',
  keepLead: (creatorPercent: number, newfoundPercent: number) =>
    `You keep ${creatorPercent}% of every gift. The fan pays Newfound's ${newfoundPercent}% fee and the payment fee.`,
  legacyLead: `You keep ${LEGACY_CREATOR_PERCENT}% of each gift. Newfound keeps ${LEGACY_NEWFOUND_PERCENT}% and covers the payment fee.`,
  mixedLead: `These gifts use two share rules. Gifts from 29 December 2026 keep 100% of the gift. Older gifts keep ${LEGACY_CREATOR_PERCENT}%.`,
  testNote: 'These are test payments. They are not real money.',
  payoutNote: 'Payouts are not open yet. This ledger records your share.',
  summaryGross: 'Your share',
  summaryCommission: (percent: number | null) =>
    percent === null ? 'Newfound share' : `Newfound share (${percent}%)`,
  summaryFee: 'Payment fee (paid by the fan)',
  summaryFeeLegacy: 'Payment fee (paid by Newfound)',
  summaryFeeMixed: 'Payment fee',
  via: (referrer: string) => ` · from ${referrer}`,
}

export const RULES_GIFTS = {
  heading: 'Gifts',
  lines: [
    'You can give a gift to a creator from their page, or from their gift link at /gift. A creator can share one gift link with their fans.',
    'A fan can send a cash gift from ₦500, or gift one of the creator works with a name, a greeting and a link to share.',
    `The fan pays Newfound's ${NEWFOUND_PERCENT}% fee and the payment fee. The creator keeps ${CREATOR_PERCENT}% of the gift.`,
    'Newfound also asks at a few real moments, such as after you finish three works by one creator in a week. These suggestions follow hard limits:',
    'At most two suggestions a week.',
    'Never more than one a day.',
    'No suggestions from 22:00 to 07:00 on your device.',
    'No suggestions for 72 hours after you give a gift, and none for that creator for 14 days.',
    'Premium listeners are never asked.',
    'You can turn suggestions off in Account at any time.',
    "Your name shows on a creator's gift wall only if you choose to show it. Amounts are never shown on a gift wall.",
    'A gift is a payment to a creator. It is not a charity donation and it does not buy a share of the work.',
  ],
}
