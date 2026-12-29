# 0038. The fan covers the gift fee

- Status: decided
- Date: 2026-12-29
- Replaces the share rule in [0036](0036-gift-links-fan-landing-and-share.md) and the gift settlement rule in [0037](0037-whop-gift-rail.md).

## Decision

- The creator keeps 100% of the gift. The fan pays a Newfound fee of 5% of the gift, plus the payment fee.
- Whop and Paystack checkout charge the fan a grossed-up total: gift, plus the 5% Newfound fee, plus a fee estimate. The Whop estimate uses 4.5% + $0.30 as the rate buffer. The Paystack estimate uses 4% + NGN 100 as the rate buffer. The fan sees the breakdown before paying.
- A gift payment row stores the gift in `amount` and the total charged to the fan in `chargeAmount`. For Whop, `usdCents` remains the gift in US cents. Membership and circle rows store their price in `amount` and do not set `chargeAmount`. Gift rows opened before this change have no `chargeAmount`.
- On settlement the actual rail fee is stored in `fee`. Newfound's share is the 5% fee of the gift. Any part of the fee estimate not used goes to the creator. If the actual fee is higher than the estimate, Newfound covers the gap before the creator share drops.
- A refund recomputes the creator share and the Newfound share from the settled split. The amount kept after the stored fee is split in proportion to the settled creator share and Newfound share. A refund never raises the Newfound share above its settled value. The studio ledger states the old rule, the new rule, or both when old and new gifts are present.
- A started row with no `chargeAmount` settles with the old 20% share, because the fan paid only the gift amount for that row.
- Payouts are manual for now. The plan is one payout each month, with a minimum of NGN 1,000.
- Gift limits stay as they are: Whop $1 to $66.66, Paystack from NGN 500.

## Why

Whop charges 2.7% + $0.30 on a domestic card, 4.2% + $0.30 on an international card, and 3.9% + $0.30 on Nigerian bank transfer or OPay. The fixed $0.30 is 19.2% of a $2 gift, so a 20% platform share was needed just to cover the fee on small gifts. With the fan covering the fee, the creator keeps the whole gift on every amount and Newfound never loses money on a gift. A 5% fee is in line with tip platforms and below the standard Patreon fee.
