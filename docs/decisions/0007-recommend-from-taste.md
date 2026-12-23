# 0007. Recommend from what people do

- Status: decided
- Date: 2026-12-23

## Decision

Recommendations come from what a person plays, likes, repeats, gives and skips. They are not a fixed list.

Each group of 10 results in the demo has:

- 5 that are near what the person is used to
- 2 of a kind that is new for the person
- 2 creators that fewer than 100 people have seen
- 1 creator who earned a larger audience

Each reason on the page comes from the ranking code. We do not write reasons by hand.

## Why

The owner asked for recommendations that use what people are used to. The places for new creators stop the page from showing only creators who are already popular.

## Open questions

- The mix of 5, 2, 2 and 1 was chosen when we built the demo. Real people have not tested it.
- The last two numbers depend on [decision 0009](0009-visibility-steps.md).
