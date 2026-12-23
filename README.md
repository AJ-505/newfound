# Newfound

Newfound helps people find new African creators: music, drawings, paintings, photography, film and fashion. This repository holds stage 1, the Discover page prototype.

This is a preview. The creators, titles and numbers are samples. The page tells search engines not to list it.

Live address: https://newfound-app.vercel.app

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
