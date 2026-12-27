# 0035: Real creators who have not joined yet ("Found on the web")

Status: accepted, 27 Dec 2026. Build in progress.

## Background: how Spotify got its catalog

Spotify did not sign artists one by one. In 2008, before launch, it signed licence deals with the major labels (Universal, Sony, Warner, EMI) and with Merlin, the group of independent labels. The labels got shares in Spotify and advances. On day 1, every artist on those labels was in the app. Reports say the first private beta also used some unlicensed files. Newfound does not take that risk.

Newfound cannot buy a major-label licence today. So it shows real creators in a way that needs no licence, and it lets each creator take over their own page.

## Decision

Real creators who have not joined Newfound get a "Found on the web" page.

A page shows:

- Name, art form, sub-genre, country and city.
- One short line about why they are worth a listen, with the source named (for example "OkayAfrica 2026 list"). No long quotes.
- Buttons that open their real public pages: YouTube, Audiomack, Instagram and others.
- "Not on Newfound yet".
- "Is this you? Claim this page". It opens sign-in, then makes a claim request that the owner approves.
- "Remove my page". It hides the page at once.

Discover gets a "Found on the web" shelf (20 per load, paginated). These creators also show in search.

## Hard limits

1. Newfound never hosts or copies their songs, pictures or videos. It only links to their own pages. Copying their work without permission is copyright infringement, and one complaint can take the site down.
2. No photos. The page uses a generated initials mark in the brand colours.
3. No gift, circle or Premium button on an unclaimed page. Taking money in a creator's name without consent can count as fraud and can close the payment account.
4. Only public profile links are stored. Never business emails, follower counts or research notes.
5. The source catalog is private. It lives in the private repo AJ-505/newfound-win, never in this public repo. An import script in `tools/` reads it from a path argument and writes to the Convex table `listedCreators`.

## Open question: top artists (for example Burna Boy)

The top artists make the app compelling, but Newfound has no licence for their music. The options, from fastest to slowest:

1. **"Found on the web" pages for top artists too.** They link out, the same as for every other creator. This works now.
2. **Official YouTube embeds.** The YouTube player can play an artist's official video inside Newfound. YouTube allows this, and the artist still gets the views and the ad money. The player must stay visible. This is the fastest legal way to make top artists playable inside the app.
3. **A partnership with a label or distributor that backs new African artists** (for example emPawa, Mavin, Chocolate City, Africori, Platoon, ONErpm). One deal brings many artists at once. This needs talks and probably money, so it comes after the first revenue.
4. **Major-label licences.** This is how Spotify did it. It needs large advances. It is not possible for now.

## Related

- Catalog research: AJ-505/newfound-win, `catalog/merged/` (9,831 creators, priority 1 to 4).
- 0034: sample songs are real CC recordings.
