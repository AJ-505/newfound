# 0032. Premium price, Whop Founding link, circles, share cards and the payment seam

- Status: decided
- Date: 2026-12-27

## Decision

- The platform membership is called Newfound Premium. Monthly is NGN 1,500. The yearly Founding Premium is USD 7 once for 12 months, about NGN 10,000, paid on Whop. Both prices live in `convex/money.ts`.
- Paystack stays the first payment provider. Checkout goes through one function, `checkoutUrl` in `convex/provider.ts`, and Paystack messages settle through one webhook handler, `convex/http.ts`, then `payments.settle`. A second provider adds a checkout function and a signed webhook route that calls the same settle mutation.
- Free listeners get a five second house ad every three songs played. The ad promotes Premium and a creator. Premium members never see ads. Premium status comes from the existing `memberships` table through `membership.premium`.
- Creator circles are a small feature. A creator sets one monthly amount. Fans join monthly or yearly through Paystack. A yearly pass is ten times the monthly amount. Members read posts the creator writes in the studio. Queries are paginated and indexed. Payment settlement updates one member row and one circle counter, with no fan-out writes.
- Share cards use Open Graph and Twitter meta on `/`, `/creator/$creatorId` and `/work/$workId`. Public share data comes from `convex/share.ts`. The default image is `public/og/default.png`.
- The site stays `noindex, nofollow` and the sample creators stay until the owner says otherwise.

## Why

The owner set these prices and the Whop checkout for the Hackmas contest. TrustMRR reads Whop but not Paystack. A small seam keeps the next provider cheap.
