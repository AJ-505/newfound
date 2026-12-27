# 0033. Gift moments in the player

- Status: decided
- Date: 2026-12-27

## Decision

Newfound shows a short gift suggestion after a real listening moment. The full rule lives in `src/gifts/rules.ts`.

- Premium listeners are asked too, with the same moment rules and hard limits as free listeners.
- For Premium, the card is a quiet inline card at the top of the page. It never covers the player and never pops up. Its copy thanks the listener for supporting Newfound before it invites a gift to the creator.
- For free listeners, the card sits above the player bar, closes on Escape or after 12 seconds, and never starts while a house ad is on.
- A public name on the gift wall is opt in and the toggle starts off. The gate and caps are tested in `src/gifts/rules.test.ts`, `src/gifts/copy.test.ts` and `convex/gifts.test.ts`.
