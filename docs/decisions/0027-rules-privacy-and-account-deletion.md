# 0027. Rules, privacy notice and account deletion

- Status: decided
- Date: 2026-12-24

## Decision

- `/rules` holds the rules and the privacy notice. A person can read it before they sign in. The sign-in page, Discover and the account page link to it.
- The notice says only what the app does now. When the app starts to save something new, change the notice in the same push.
- A creator must be 18 or older. The declaration in the studio already says this.
- A person can delete their account at `/account`. This deletes their likes, interests, history, reports, creator page, works and files, and then their Clerk account. Old invites and pages of invited creators lose the link to that person.

## Why

People must know what we save before they agree to it, and they must be able to take it back without help from us.

## Open questions

- A lawyer has not read this text. The owner must get it checked against the Nigeria Data Protection Act before the public launch.
- What is the lowest age for a listener?
