# 0015. How we bring in real creators

- Status: decided
- Date: 2026-12-24

## Decision

Newfound shows real creators with their real names, one creator page per signed-in account. A creator makes a page in the studio and declares that the page is theirs, that they are 18 or older and that each uploaded work is their own. The server refuses a profile or work without the declaration.

The first creators are invited by a link from another creator's studio page, or they can start their own page at `/studio`. A creator can make invite links for other creators. Each invite link works once.

We do not contact creators ourselves and we do not copy a phone number, an email address or a face photo to the site. A creator adds their own work.

## Why

Creators must control their name, their work and their money. The declaration records who said the work is theirs. An invite link gives the first creators a clear way in without collecting contact details.

## Open questions

- Who do we invite first? That is for the owner to say.
- What share do creators get? That waits for decisions 0016 and 0017.
- Do we use players from other services? YouTube does not let us charge people to watch its player. Spotify does not let us use its player for commercial purposes. We host uploaded files in Convex storage now. Read the rules again before adding a player from another service.
