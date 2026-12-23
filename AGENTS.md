# Rules for agents

- Write no comments in code.
- Use no em dashes in copy, code or documents.
- Add no AI attribution to commits, pull requests or files.
- Put no example prompts on the page.
- Edit `src/`, `convex/`, `ranking/` and `scripts/`, not the built files in `.output/` or `dist/`. Run `pnpm check` before you commit.
- `convex/_generated/` comes from `npx convex codegen`. `src/routeTree.gen.ts` comes from `pnpm generate-routes`. Commit both.
- Add each new picture, sound or font to `SOURCES.md` with its real licence. `pnpm check:media` stops if you do not.
- Do not present sample creators as real people. Mark every sample creator and work as sample on the page.
- The repository is public. Commit no keys and no contact details of real people.
- Keep the `noindex` rule until the owner approves a public release.
- The stack is TanStack Start, Convex, Clerk with Google only, pnpm, Oxlint and Prettier. Ask the owner before changing it.
- Run the browser test after each page change. Look at the captures.
- Read `docs/decisions/` before you start. Record each new decision there. Do not build on a decision with the status open.
- The server rules in `ranking/ALGORITHM.md` must stay true in `convex/events.ts` and `convex/discover.ts`. Add a test for each rule change.
