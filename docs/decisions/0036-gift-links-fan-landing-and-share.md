# 0036. Gift links, fan landing and one gift share setting

- Status: decided
- Changed by: [0038-fan-covers-gift-fee.md](0038-fan-covers-gift-fee.md)
- Date: 2026-12-27

## Decision

- Every claimed creator has a public gift link at `/gift/to/<creatorId>`. The page works on a phone, shows the creator, the cash gift and work gift options, the gift wall, and a social preview. A signed-out fan sees the page and signs in with Google when they choose to give.
- `/gift` is the fan gift landing page. It explains the two ways to give (a cash gift from NGN 500, or a gift of one work with a greeting and a link) and lists real creator pages with at least one visible work.
- A fan page can add `?ref=<tag>` to a gift link or to `/gift`. The server stores the tag as `payments.referrer` (lowercase letters, numbers, `-` and `_`, at most 40 characters). A bad tag is dropped and never blocks a payment. The tag appears on the creator ledger. The public gift wall never returns it.
- Creators get the same gift link in the studio with a copy button and a WhatsApp share link. Creator pages show the gift call to action and the share link.
- `GIFT_COMMISSION_BPS` in `convex/money.ts` is the single source for the platform share on gifts. `commissionOf` and `creatorShareOf` derive both amounts. On settle, each gift payment stores `commission` and `creatorShare`. A refund recomputes both on the amount kept. The studio shows the gross, the Newfound share, the Paystack fee it covers, and the creator share.
- Gifts stay on Paystack test mode until the owner sets a live key and `PAYMENTS_LIVE=yes`. The site says when payments are in test mode.

## Owner decision needed

- The commission rate is not set in a repo decision. The pricing model recommends 20% (creator keeps 80%, Newfound covers the Paystack fee). The code uses 20% so the ledger and copy agree. The owner must confirm or change `GIFT_COMMISSION_BPS` before outreach quotes a share. It is one value in `convex/money.ts`.

## Future

- Payouts to creators are not connected yet. The studio says so.
