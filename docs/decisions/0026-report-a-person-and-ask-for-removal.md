# 0026. Report a person, and ask for a removal without an account

- Status: decided
- Date: 2026-12-24

## Decision

- A signed-in person can report a real creator from the creator page, one time for each creator. This adds to [0024](0024-report-hide-and-remove.md).
- The owner of Newfound can hide a creator page. All its works leave Discover. The creator still sees the page in the studio, with a line that says it is hidden.
- Anyone can ask for a removal at `/removal`, without an account. The form asks what to remove, why, and a contact for the answer.
- When the owner closes a request, the server deletes the contact.
- The server holds 300 open requests at most and refuses the same request twice.

The review commands are internal, so the public site cannot call them:

```bash
npx convex run --prod moderation:openReports
npx convex run --prod moderation:hideCreator '{"creatorId":"..."}'
npx convex run --prod moderation:keepCreator '{"creatorId":"..."}'
npx convex run --prod removals:openRequests
npx convex run --prod removals:closeRequest '{"id":"..."}'
```

## Why

A person whose work was taken must not need an account to get help. The limit stops one bad visitor from filling the database.

## Open questions

- Nobody gets a message when a request comes in. The owner must run the command. Do we want an email or a chat message?
- One bad visitor can fill the 300 places and block others. Add a bot check if this happens.
