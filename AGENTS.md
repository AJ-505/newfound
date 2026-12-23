# Rules for agents

- Write no comments in code.
- Use no em dashes in copy, code or documents.
- Add no AI attribution to commits, pull requests or files.
- Put no example prompts on the page.
- Edit `src/` and `ranking/`, not the built files in `public/`. Run `python3 build.py`, then commit both.
- Do not edit `ranking/rank.browser.js`. Make it from `rank.mjs` with the command in `ranking/ALGORITHM.md`.
- Add each new picture, sound or font to `SOURCES.md` with its real licence. The build stops if you do not.
- Do not present sample creators as real people.
- The repository is public. Commit no keys and no contact details of real people.
- Keep the `noindex` rule until the owner approves a public release.
- Run the browser test after each change to the page. Look at the captures.
- Read `docs/decisions/` before you start. Record each new decision there. Do not build on a decision with the status open.
