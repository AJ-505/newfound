# Newfound

Newfound helps people find new African creators: music, drawings, paintings, photography, film and fashion. This repository holds stage 1, the Discover page prototype.

This is a preview. The creators, titles and numbers are samples. The page tells search engines not to list it.

Live address: https://newfound-app.vercel.app

This repository is public. Do not commit keys, or contact details of creators or teammates.

## Start here

1. Open the live address to see what exists now.
2. Read [ROADMAP.md](ROADMAP.md) for the plan.
3. Read [docs/decisions/](docs/decisions/README.md) for what we decided, why, and what is still open. Write each new decision there.
4. Get the code and open the page:

```bash
git clone https://github.com/AJ-505/newfound.git
cd newfound
python3 build.py
```

Then open `public/index.html` in a browser. Everyone can clone the repository. To push, ask the owner to add you as a collaborator. There is nothing to install except Python 3. The ranking tests also need Node.js.

## Build

```bash
python3 build.py
```

The command joins the files in `src/` and `ranking/` and writes `public/index.html`, `public/data.js` and `public/rank.browser.js`. It needs only Python 3. It stops if a picture, sound or font is missing, is not used, or is not in `SOURCES.md`.

Open `public/index.html` in a browser. No server is necessary.

## Folders

| Folder | Contents |
| --- | --- |
| `src/` | Page, style, app code and sample data |
| `ranking/` | Recommendation module, its tests and `ALGORITHM.md` |
| `public/` | The built page and its pictures, sounds, fonts and licences |
| `tests/` | Browser test and live address test |
| `docs/decisions/` | One file for each decision |
| `tools/` | The code that made the sample songs |

## Test

```bash
python3 build.py --check
node --test ranking/rank.test.mjs
CHROME=/path/to/chrome-headless-shell node tests/browser.mjs
CHROME=/path/to/chrome-headless-shell node tests/live.mjs https://address/
```

The browser tests save captures in `captures/`. Git ignores that folder.

## Deploy

Vercel builds each push to `main`. The build runs `python3 build.py --check` and publishes `public/`. If `public/` is old, the build fails.
