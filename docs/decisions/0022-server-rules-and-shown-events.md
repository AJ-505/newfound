# 0022. The server counts signed-in people and saves shown events

- Status: decided
- Date: 2026-12-24

## Decision

The server obeys the rules in [ALGORITHM.md](../../ranking/ALGORITHM.md):

- Every view and response belongs to a Clerk account. A random account key stands in for the Clerk id in the response rows that the ranking code reads.
- `markShown` saves a `shown` event once for each account and creator when a card comes on the screen.
- The totals count different signed-in people once for each creator. Plays do not add to the count.
- A finish or a return counts only when that account also has a `shown` event for the creator.
- Every response saves the creator, the work when there is one, the type and the time. Duplicate events of the same type for the same work on one day are not saved twice.
- A creator does not count for their own page. The server does not save their views of it or their responses to it.
- Likes are saved per account and work. Interests are saved per account and cleaned against the vocabulary in `convex/vocabulary.ts`.
- The Discover query builds the response rows for the ranking code, so its trust limit works on real accounts.

## Why

Totals without accounts could be pushed up by false accounts. Rule 0008 in [0008](0008-count-people-not-plays.md) needs the server to know who saw what. The tests in `convex/events.test.ts` cover the rules.

## Open questions

- Live traffic is not tested yet. The queries read all views and events now; use indexes when the number grows.
- The ranking code still needs enough real people for its response rates to mean much.
