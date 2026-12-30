# 0037. Whop gift checkout and the TrustMRR rail

- Status: decided
- Changed by: [0038-fan-covers-gift-fee.md](0038-fan-covers-gift-fee.md), [0039-whop-payment-check-and-money-fields.md](0039-whop-payment-check-and-money-fields.md)
- Date: 2026-12-27

## Decision

- Whop is the live gift rail, so gift revenue is visible to TrustMRR. Whop adaptive pricing is enabled on the Newfound Gift product, so a buyer in Nigeria sees the converted Naira price with local methods such as OPay and Nigerian Bank Transfer, while the payment still settles through Whop. Paystack stays in test mode until the owner sets a live key and `PAYMENTS_LIVE=yes`.
- `payments.startWhopGift` opens a `started` payment row with reference `whopgift-...`, `provider: 'whop'`, the creator, the kobo amount, `usdCents`, the public name, the referrer, and the work, name and greeting for a personal gift. It then creates a Whop checkout configuration with an inline hidden one-time USD variant under `WHOP_GIFT_PRODUCT_ID` and metadata `{ kind: 'gift', reference, creatorId }`. The fan goes to `purchase_url`.
- The Whop gift range is USD 1.00 to USD 66.66. This maps to the existing kobo limits at 1 USD cent = 1,500 kobo. Presets are $2, $5 and $10, default $5. The form shows the naira equivalent before checkout.
- `/whop` keeps one verifier, `verifyWhopSignature`, and one normalizer, `normalizeWhopEvent`. Events with metadata `kind: gift` route to `whop.applyGiftEvent` before the founding plan filter. Founding Premium handling is unchanged.
- `applyGiftEvent` settles once by reference, checks the amount in kobo, records `fee`, `paidAt`, `whopPaymentId`, `commission` and `creatorShare` from `GIFT_COMMISSION_BPS` through `giftShares`, and keeps the creator and referrer. `payment.failed` marks a started gift failed. A gift event never creates a Premium membership. An amount mismatch is logged and leaves the row started.
- `giftLedgerMode` in `convex/provider.ts` returns live when Whop live or Paystack live is configured, else test when either test rail exists. The public wall and the studio ledger use it. Test rows do not count as real earnings when a live rail is on.
- `payments.giftOptions` returns readiness only: Paystack mode, Whop mode and limits, and presence booleans for `apiKey`, `accountId`, `productId` and `webhookSecret`. It never returns a value.
- The gift UI shows a provider choice when both rails are configured. Whop is the default and uses adaptive pricing for local currency at checkout. Paystack naira stays available in test mode. Rules, landing, gift pages, the paid page and studio earnings read `giftOptions` for the real status.
- The Whop API key needs the Create plans scope to make the inline gift variant, and Delete checkout configurations lets test links be cleaned up. Without Create plans, checkout creation returns 403.

## Configuration

Convex production settings:

- `WHOP_API_KEY`
- `WHOP_ACCOUNT_ID`
- `WHOP_GIFT_PRODUCT_ID` from a hidden product in the same Whop account
- `WHOP_WEBHOOK_SECRET`
- `WHOP_FOUNDING_PLAN_ID`
- Optional sandbox only: `WHOP_API_URL=https://sandbox-api.whop.com/api/v1`. A URL with `sandbox` saves gifts as `mode: test`.

Whop webhook endpoint: `https://famous-elephant-913.convex.site/whop`, with `payment.succeeded` and `payment.failed` (plus the existing membership events).

## TrustMRR and Hackmas

1. Set the Whop env names on Convex production. Confirm `payments.giftOptions.whop` is non-null.
2. Make one small live Whop gift to a claimed creator. Confirm the payment appears in Whop, in studio earnings, on the gift wall and on `/paid`.
3. In TrustMRR, connect the Whop account that owns the payments. TrustMRR reads Whop, not Paystack.
4. On hackmas.dev, edit the Newfound product and add the TrustMRR link. Use only completed customer payments, never self purchases or arranged sales.

## Open

- Creator payouts are not automated. The ledger records each creator share.
- Real Whop API calls need a sandbox or live key check. Unit tests stub the Whop HTTP call.
