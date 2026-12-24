# 0028. Count interest before we sell memberships

- Status: decided
- Date: 2026-12-24

## Decision

- The membership window says that memberships are not open yet.
- A signed-in person can press "I want this". We count each account one time, and the person can undo it.
- We take no payment and promise no message.

```bash
npx convex run --prod membership:countWanted
```

## Why

We have not chosen a payment provider, see [0016](0016-payments-provider.md). The old window showed a price and had no next step. The count tells us if people want a membership at ₦1,000 before we build it.
