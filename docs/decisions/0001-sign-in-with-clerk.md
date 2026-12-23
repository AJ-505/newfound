# 0001. Sign in with Clerk and Google

- Status: decided
- Date: 2026-12-23

## Decision

People sign in to Newfound with Clerk, through the Clerk integration for Convex. "Sign in with Google" is the only sign-in method for now.

This is planned work. The demo has no sign-in.

## Why

The owner already uses this setup in LifeOS, and it works with our stack. Accounts must come first, because likes, uploads, payments and fair counting all need to know who a person is. One method is less work to build and support.

## Reference

Use [AJ-505/life-os](https://github.com/AJ-505/life-os) as the example:

- `src/routes/__root.tsx` puts `ConvexProviderWithClerk` inside `ClerkProvider`
- `src/start.ts` adds the Clerk middleware
- `src/auth/LoginScreen.tsx` and `src/routes/sso-callback.tsx` hold the sign-in screen and the return from Google
- `convex/auth.config.ts` tells Convex to trust Clerk, with the setting `CLERK_JWT_ISSUER_DOMAIN`

LifeOS also asks for access to Google Calendar. Newfound does not need that.

## Open questions

- When do we add a method for people who do not use Google?
- Do listeners and creators use one type of account or two?
