# 0020. Accounts and the real app replace the static demo

- Status: decided
- Date: 2026-12-24

## Decision

The Discover page now runs as a TanStack Start app in this repository, with Convex for data and files and Clerk for accounts. People sign in with Google through Clerk before they use Discover. Each account saves its likes, interests, views and responses.

The stack is the one in [0014](0014-product-stack.md), the sign-in setup follows [0001](0001-sign-in-with-clerk.md), and the design stays the black and gold glass Discover page from [0006](0006-black-and-gold-glass-design.md). The page keeps the `noindex` rule until the owner approves a public release. No domain was bought.

This replaces the static release in [0010](0010-first-release-is-a-demo.md).

## Why

Stage 1 needs accounts, saved likes and interests, and a server. The first release was a static page and could not save anything. Keeping the work in this repository keeps the live address and the history together.

## Open questions

- When do we add a sign-in method for people who do not use Google?
- Do listeners and creators need separate account types later? One account can open Discover and also make one creator page now.
- Do we show a public preview before sign-in later? Everyone signs in before Discover now.
