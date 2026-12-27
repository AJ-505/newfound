import type { MomentId } from '../../convex/giftRules'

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
  tipLead: (creator: string) => `Say thank you to ${creator} with a gift.`,
  personalLead: (creator: string) =>
    `Pay for a work by ${creator} and send it with a greeting. You get a link to share.`,
  nameLabel: 'Show my name next to this gift',
  nameHelper: (creator: string) =>
    `Your name will show on ${creator}'s page. Leave it off to give as A supporter.`,
  nameFieldLabel: 'Name on the wall',
  namePlaceholder: 'First name is fine',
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
  words: (amount: string, creatorName: string) =>
    `You gave ${amount} to ${creatorName}.`,
  thanks: (creatorName: string, note: string) => `From ${creatorName}: ${note}`,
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
}

export const RULES_GIFTS = {
  heading: 'Gifts',
  lines: [
    'You can give a gift to a creator from their page at any time.',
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
