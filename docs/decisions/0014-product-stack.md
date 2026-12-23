# 0014. The stack for the real product

- Status: decided
- Date: 2026-12-23

## Decision

The real product uses TanStack Start, Convex and pnpm, with Oxlint for linting and Prettier for formatting. Sign-in is with Clerk, as in [decision 0001](0001-sign-in-with-clerk.md).

The demo does not use this stack. It is plain HTML, CSS and JavaScript with a small Python build.

## Why

This is the standard stack of the owner for new projects. A different stack needs approval from the owner first.

## Open questions

- Does the real product start in this repository or in a new one?
