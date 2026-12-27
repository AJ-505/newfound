# 0031. Context.dev fills profiles and finds creators

- Status: decided
- Date: 2026-12-27
- Replaces the open question in [0018](0018-hackmas-and-context-dev.md)

## Decision

Newfound uses Context.dev in two places, with one Convex module and one budget cap of 20,000 credits (USD 40).

1. **Fill a profile from a link.** In `/studio`, a creator pastes an Instagram, X, Audiomack, Spotify, Behance or personal site link. Newfound reads the public page with Context.dev Scrape and JSON extraction. The form fills with the name, bio, art form, city, language and links. The creator checks every field and saves. The links show on the public creator page. One new link costs 5 credits. The same link is never paid for twice, because Convex stores every completed result.
2. **Find creators for the owner.** Only the account named in `OWNER_USER_ID` sees the finder in `/studio`. It runs two Context.dev searches, web and news, for African creators with blog or press praise. It shows links, dates and highlight passages. The owner writes to each creator by hand, as [0029](0029-owner-writes-to-creators.md) says. The tool sends no messages and stores no contact details. One new search pair costs 4 credits and is cached for 14 days.

The profile fill comes first. It raises the number of creators who finish a page, and it gives each creator links to share. It costs about USD 1 for 100 creators.

The API key lives only in the Convex deployment variable `CONTEXT_DEV_API_KEY` and is sent as a Bearer token. No key goes to the browser or the repository.

## Why

Hackmas requires Context.dev use. The contest ranks verified profit. Profit needs creators with pages, visitors and fans. The profile fill removes typing from the first creator step and is visible to every creator and visitor. The owner finder saves research hours in the 100 creator plan in [0029](0029-owner-writes-to-creators.md).

## Open questions

- Where does the USD 40 Hackmas credit arrive? Check Billing and Redeem a code in the Context.dev dashboard, or ask hello@context.dev.
- Do we add share card images from Context.dev later? That needs a page route with server meta tags, so it waits until after launch.
