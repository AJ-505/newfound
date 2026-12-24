# 0030. How payments work in test mode

- Status: decided
- Date: 2026-12-24

## Decision

- Paystack shows its own payment page. Newfound never sees a card number.
- A membership is one Paystack plan of ₦1,000 each month for all of Newfound, as in the demo.
- A gift is between ₦500 and ₦100,000. A creator cannot give a gift to their own page.
- The server believes a payment only after Paystack confirms it: a webhook message with a correct signature, or a check when the person returns. Both save the same record, and a repeated message changes nothing.
- Each payment is saved as test or live. Test payments never count as real earnings.
- The creator sees each gift in the studio, before the Paystack fee and before our share. They do not see who gave it.
- A refund lowers the amount that the creator sees.
- A gift does not change the places in Discover. A test checks this.
- When a person deletes their account, the membership stops and we keep the amount and date without the person.
- Money is whole kobo in one type, from `convex/money.ts`. `pnpm check:money` stops a release that uses another type.

Paystack sends its messages to `/paystack` on the Convex site address. The keys are in the Convex settings: `PAYSTACK_SECRET_KEY` and `PAYSTACK_PLAN_CODE`. A live key does nothing until the owner also sets `PAYMENTS_LIVE` to `yes`.

To return a payment:

```bash
npx convex run --prod payments:refund '{"reference":"..."}'
```

## Why

A small flow that works in test mode shows problems before real money moves.

## Open questions

- How much of a membership goes to creators, and how much commission do we take? See [0004](0004-two-sources-of-income.md). The studio says that the share is not set.
- How and when do we pay creators? See [0016](0016-payments-provider.md).
