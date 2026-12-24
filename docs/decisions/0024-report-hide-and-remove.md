# 0024. Report, hide and remove work

- Status: decided
- Date: 2026-12-24

## Decision

- A signed-in person can report a real work from its page. The reasons are: it is not their work, it is harmful, or another problem. One person can report a work one time.
- A report does not hide the work. The owner of Newfound reviews the reports and decides.
- A creator can remove their own work in the studio. This deletes the record and its files, and closes the open reports about it.
- A creator page can hold 40 works.

The owner does the review with the Convex command line or the Convex dashboard. The functions are internal, so the public site cannot call them:

```bash
npx convex run --prod moderation:openReports
npx convex run --prod moderation:hideWork '{"workId":"..."}'
npx convex run --prod moderation:keepWork '{"workId":"..."}'
```

`hideWork` takes the work off Discover and closes its reports. The creator still sees it in the studio, marked as hidden. `keepWork` puts it back and closes its reports.

## Why

Report and remove must be ready before the first real upload. If reports hid work automatically, a few false reports could silence a creator. A review page for one reviewer is more than the product needs now.

## Open questions

- Who reviews the reports when there are many?

A person who has no account can ask for a removal, see [0026](0026-report-a-person-and-ask-for-removal.md).
