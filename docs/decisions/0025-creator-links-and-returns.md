# 0025. Creator links, returns and the visit order

- Status: decided
- Date: 2026-12-24

## Decision

- Each creator page has an address, `/?creator=<id>`. A person who opens the link signs in first, as [0020](0020-discover-app-with-accounts.md) says.
- A creator page does not save `shown` events. Only the Discover lists do. A shared link cannot increase the rate of a creator.
- A return is a second visit to the same work. For a song or a film, it is a play after a full listen or a full watch. For a picture, it is an open on a later day (UTC).
- Discover reads the list of creators one time for each visit. The likes and interests of the person stay live. Cards do not move while a person looks at them.

## Why

Creators need a link to share. The ranking needs a clear meaning for "return" that a double click cannot trigger. A live list changed the order when any other person did something, and it read all the events again each time.

## Open questions

- Do people who are not signed in see a creator page from a shared link later?
