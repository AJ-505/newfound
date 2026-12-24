# 0016. Paystack handles the payments

- Status: decided
- Date: 2026-12-24

## Decision

Paystack takes the payments for memberships and gifts. We start in test mode, where no real money moves. The owner switches on live payments.

We compared three options:

- Paystack: low fees for people in Nigeria. Chosen.
- Flutterwave: also used in Nigeria.
- Whop: can pay out to Nigeria, but its fees take a large part of a ₦1,000 payment.

## Why

Paystack accepts naira and has low fees on a small payment such as ₦1,000.

## Open questions

- Do we need a second provider for people abroad?
- How and when do we pay creators? The app keeps a record of what each creator earned. It does not pay them out. A wallet that holds money for people can need a licence from the Central Bank of Nigeria, so ask an expert first.
