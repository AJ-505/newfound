# 0008. Count people, not plays

- Status: decided
- Date: 2026-12-23

## Decision

The server saves the account for each response to a creator. The rules are:

- Count signed-in people, not the number of plays.
- Count a full listen or a return only if Discover showed the creator to that person.
- Save a view when the card is on the screen.
- Give little trust to an account that responded to only a few creators.

## Why

If we save only totals, false accounts can push a creator up. In our test, 300 false accounts moved a weak creator from 0% to 15% of the pages. With a record for each account, the share did not go up.

## Open questions

- We tested this with simulated people only. Slow, large attacks and real people are not tested.
- The method is in [ALGORITHM.md](../../ranking/ALGORITHM.md).
