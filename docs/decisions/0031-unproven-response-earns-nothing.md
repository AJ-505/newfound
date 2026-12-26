# 0031. A response earns at most what its rows prove

- Status: decided
- Date: 2026-12-26

## Decision

- The ranking counts a creator's response only from rows whose account has trust. With no trusted rows, a creator's finishes count as nothing: the response sits at or below the usual rate, so it cannot lift a creator above ordinary work and it cannot earn the next step. A rate below usual still counts against a creator.
- The usual rate is measured only from creators with trusted rows.
- After 100 people, a creator continues only while the response is better than usual, not equal to it.

## Why

With totals only and no account rows, 300 false accounts moved a weak creator from 0% to 15% of a new listener's pages, because a perfect false rate beat the usual rate and opened the next-step place. The server always sends response rows together with the totals, so a real creator keeps a real response. The ranking now treats an unverified total as a claim, not as proof.

## What changed

- `ranking/rank.mjs` counts accepted rows for each creator and uses them to decide whether a response can beat usual.
- `ranking/ALGORITHM.md` has the new rule and the new test numbers.
- The test "after 100 people the next step depends on the response" now gives rows, and a new test checks that totals alone cannot earn the next step.
- In the last run the same attack moved no listener: newListener 0% of pages before and 0% after.

## Open questions

- Should Discover show counts for a creator whose counts no one can check? The sample creators carry invented totals into the ranking, and now rank as ordinary work.
