# 0039. Whop payment check and money fields

- Status: decided
- Date: 2026-12-30
- Changes the settlement fields in [0037](0037-whop-gift-rail.md).

## Decision

- Whop payment events accept the current Money objects and the older numeric fields. Settlement compares the account total in USD to `chargeAmount`. The rail fee is `total` minus `amount_after_fees` when both are present. Buyer presentment currency and buyer fees do not change the expected amount.
- `payments.confirm` checks a started Whop gift with the Whop API instead of returning at once. It reads the `payment_id` that Whop adds to the return link. Without that id it lists recent paid payments for the gift product and matches the gift reference in metadata.
- A fetched payment settles only when its account, product, metadata kind and metadata reference match the stored gift. An open payment stays started. A void or uncollectible payment marks the gift failed.
- The paid page shows `Checking…` while a confirmation request runs.

## Why

The Whop webhook sends Money objects such as `total` and `amount_after_fees`, so the old numeric readers saw zero and left paid gifts started. The Check again button called the same confirm action, which returned the started row without asking Whop. Reading the payment on return fixes gifts whose webhook is late or missing.
