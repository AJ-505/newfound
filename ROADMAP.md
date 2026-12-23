# Roadmap

This is the plan from the demo to a public product. The stages are in order, but some can run at the same time. We have not set dates for the stages. The choices behind them are in [docs/decisions/](docs/decisions/README.md).

## Live now: the Discover demo

Address: https://newfound-app.vercel.app

- Look through sample creators in music, drawings, paintings, photography, film and fashion
- Search, open a creator, and play short sample songs
- Like work, and get recommendations that follow what you do. A reload resets them.
- See what a membership could look like

The creators, titles and numbers are samples. There are no accounts, uploads, payments or saved data on a server.

Before the next stage, somebody must check the last layout changes on a real phone and a real computer. The full browser test did not run on this version.

## Stage 1: Accounts

**Goal:** people sign in with Google, and the real app replaces the static page.

- Start the app with TanStack Start and Convex
- Add sign-in with Clerk and its Convex integration, with the same setup as [LifeOS](https://github.com/AJ-505/life-os). See [0001](docs/decisions/0001-sign-in-with-clerk.md).
- Turn on "Sign in with Google" only. Other methods can come later.
- Move the Discover design into it
- Save the likes and interests of each person

Open questions:

- When do we add a method for people who do not use Google?
- Do listeners and creators use one type of account or two?
- Does the app start in this repository or in a new one?

## Stage 2: Creator profiles and uploads

**Goal:** a real creator makes a profile and adds their own work.

- Profile page, and upload for pictures, songs and films
- A creator confirms that the work is theirs
- Invite the first real creators

Open questions:

- Who do we invite first, and what do we show before they agree? See [0015](docs/decisions/0015-real-creators.md).
- What are the size limits, and what does storage cost?
- Do we fill in a profile from a link with Context.dev? See [0018](docs/decisions/0018-hackmas-and-context-dev.md).

## Stage 3: Discover with real data

**Goal:** recommendations use what real people do.

- Save each view and response with its account
- Run the ranking code on that data
- Check with real people that new creators get seen

Open questions:

- Do we accept the 100, 1,000 and 10,000 steps? See [0009](docs/decisions/0009-visibility-steps.md).
- What does a person see before they sign in?

## Stage 4: Memberships and gifts

**Goal:** fans pay, and creators get their money.

- Membership of ₦1,000 each month
- Gifts, with a commission for Newfound
- A clear record for each creator of what they earned
- Refunds and failed payments

Open questions:

- What does a member get, and how much goes to creators? See [0004](docs/decisions/0004-two-sources-of-income.md).
- Which payment provider do we use, and do we need a licence? See [0016](docs/decisions/0016-payments-provider.md).
- Is a gift a tip, a personal gift, or both? See [0017](docs/decisions/0017-what-a-gift-is.md).

## Stage 5: Safety and rights

**Goal:** people can trust what they see, and creators keep control of their work.

- Report a work or a person, and review the reports
- Remove work quickly when its owner asks
- Terms, privacy notice and age rule
- Real work replaces all the sample pictures

Open questions:

- Who reviews the reports?
- Which parts must be ready before the first real upload? We think that report and remove must be.

## Stage 6: Launch

**Goal:** open Newfound to everyone.

- Buy a domain
- Check the name in the trademark registers
- Remove the sample creators and the sample notice
- Let search engines list the site
- Test speed on low-cost phones and slow networks

Open questions:

- Which domain do we buy?
- How many creators do we need on the first day?

## One date to plan for

The Hackmas contest ends on 20 January 2027 at 19:00 Lagos time, and it counts real sales. If Newfound enters, a small part of stage 4 must be ready much earlier than this order shows. See [0018](docs/decisions/0018-hackmas-and-context-dev.md).
