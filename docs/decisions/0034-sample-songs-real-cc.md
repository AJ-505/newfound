# 0034. Sample songs are real CC recordings with credit

- Status: decided
- Date: 2026-12-27

## Decision

- The six synth loops in `public/audio` are removed. Sample songs are 12 real recordings by real African artists, under CC0, CC BY or CC BY-SA.
- Each preview is cut to 30 to 45 seconds, faded, mono at 64 kbps, and listed in SOURCES.md with artist, country, source link, licence link and the change.
- Every sample work stays marked "sample". The credit line names the real artist, the real title and the licence, and says the file was cut.
- Sample songs are not the work of the invented sample creators. The sample creator pages are placeholders until real creators upload.
- `tests/sources.test.ts` stops a build if any audio row is not CC0, CC BY or CC BY-SA, or misses a source link or licence link.

## Why

The synth loops all sound alike. A site for creators must use real music and respect creator rights.
