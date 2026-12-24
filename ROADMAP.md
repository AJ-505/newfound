# Roadmap

This is the plan from the demo to a public product. The stages are in order, but some can run at the same time. We have not set dates for the stages. The choices behind them are in [docs/decisions/](docs/decisions/README.md).

## Live now: Stages 1, 2, 3 and 5 in the app

Address: https://newfound-app.vercel.app

- **Stage 1, Accounts: built.** TanStack Start, Convex and Clerk with Google sign-in only. Likes and interests are saved for each account.
- **Stage 2, Creator pages and uploads: built.** A signed-in person can make a creator page with one declaration, upload pictures, songs or films to Convex file storage, and make a one-use invite link for another creator. Limits are in [0021](docs/decisions/0021-upload-limits-and-storage.md).
- **Stage 3, Discover with real data: built.** The server saves shown views and responses with each account, counts signed-in people and only counts finishes and returns for people who were shown the creator. Discover merges real creators with marked sample creators and runs the ranking module. Tests pass: 22 of 22 ranking tests and 39 of 39 app and Convex tests.
- **Stage 4, Memberships and gifts: built for test mode.** Memberships, tips, personal gifts, a gift record for each creator, failed payments and refunds, with Paystack. No real money moves. See [0030](docs/decisions/0030-how-payments-work.md).
- **Stage 5, Safety: built.** People can report a work or a creator, ask for a removal without an account, read the rules and the privacy notice, and delete their account. See [0024](docs/decisions/0024-report-hide-and-remove.md), [0026](docs/decisions/0026-report-a-person-and-ask-for-removal.md) and [0027](docs/decisions/0027-rules-privacy-and-account-deletion.md).

Not yet proven:

- The signed-in pages passed a browser test with a test account. One real Google account has signed in.
- Real people have not tested the recommendations. The response rates and the weights are estimates.
- Live Convex speed and cost under many visitors are not measured.

## Stage 1: Accounts

**Goal:** people sign in with Google, and the real app replaces the static page.

- Done: TanStack Start and Convex app
- Done: Clerk Google sign-in only, with `CLERK_JWT_ISSUER_DOMAIN` on Convex
- Done: the Discover design lives in the app
- Done: likes and interests saved for each account

Still open:

- When do we add a method for people who do not use Google?
- Do listeners and creators need separate account types later? One account can do both now.

## Stage 2: Creator pages and uploads

**Goal:** a real creator makes a profile and adds their own work.

- Done: creator page in the studio, with a declaration that the page is theirs and the person is 18 or older
- Done: upload for pictures, songs and films, with a declaration for each work
- Done: one-use invite links for the first creators
- Done: a creator can edit the profile, remove a work, and see how many people saw them
- Done: each creator page has a link to share, in [0025](docs/decisions/0025-creator-links-and-returns.md)
- Done: large pictures become smaller in the browser before upload
- Done: limits and storage recorded in [0021](docs/decisions/0021-upload-limits-and-storage.md)
- Next: the owner writes to the first 100 creators by hand. See the [launch plan](docs/launch-plan.md) and [0029](docs/decisions/0029-owner-writes-to-creators.md)

Still open:

- Do we fill in a profile from a link with Context.dev? See [0018](docs/decisions/0018-hackmas-and-context-dev.md).

## Stage 3: Discover with real data

**Goal:** recommendations use what real people do.

- Done: each view and response is saved with its account
- Done: shown events are saved when a card is on the screen
- Done: the server obeys the counting rules in [0022](docs/decisions/0022-server-rules-and-shown-events.md)
- Done: the ranking module runs on real totals and response rows
- Done: tests check that a new real creator gets the first lane and new visitors see it

Still open:

- Check with real people that new creators get seen.
- The 100, 1,000 and 10,000 steps are accepted for the preview in [0009](docs/decisions/0009-visibility-steps.md).
- What does a person see before they sign in? Everyone signs in first now. See [0020](docs/decisions/0020-discover-app-with-accounts.md).

## Stage 4: Memberships and gifts

**Goal:** fans pay, and creators get their money.

- Done: the app counts who wants a membership
- Done in test mode: membership of ₦1,000 each month, with Paystack. See [0016](docs/decisions/0016-payments-provider.md)
- Done in test mode: gifts. A gift is a tip or a personal gift. See [0017](docs/decisions/0017-what-a-gift-is.md)
- Done in test mode: a record for each creator of the gifts they got
- Done in test mode: refunds and failed payments
- Tested on the live site with Paystack test cards on 24 December 2026: a tip, a personal gift with its link, a membership, stopping a membership, and a declined card
- Still to see on the live site: a finished refund that lowers the creator record, and the second month of a membership
- Set the share for creators, then open live payments
- Pay creators

Open questions:

- What does a member get, and how much goes to creators? See [0004](docs/decisions/0004-two-sources-of-income.md).
- How and when do we pay creators, and do we need a licence? See [0016](docs/decisions/0016-payments-provider.md).

## Stage 5: Safety and rights

**Goal:** people can trust what they see, and creators keep control of their work.

- Done: report a work, and review the reports from the command line
- Done: a creator removes their own work, and the owner of Newfound hides a work
- Done: report a creator, and the owner hides a creator page
- Done: ask for a removal without an account
- Done: rules, privacy notice, and the rule that a creator is 18 or older
- Done: a person deletes their own account and data
- A lawyer checks the rules and the privacy notice
- Real work replaces all the sample pictures

Open questions:

- Who reviews the reports when there are many?
- How does the owner get a message when a report or a removal request comes in?

## Stage 6: Launch

**Goal:** open Newfound to everyone.

- Open with at least 100 creators. See the [launch plan](docs/launch-plan.md)
- Check the name in the trademark registers
- Remove the sample creators and the sample notice
- Let search engines list the site
- Test speed on low-cost phones and slow networks

## One date to plan for

The Hackmas contest ends on 20 January 2027 at 19:00 Lagos time, and it counts real sales. If Newfound enters, a small part of stage 4 must be ready much earlier than this order shows. See [0018](docs/decisions/0018-hackmas-and-context-dev.md).
