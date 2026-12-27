# 0023. Samples stay marked and unknown pictures were removed

- Status: decided
- Date: 2026-12-24

## Decision

- The two drawings whose artist was not confirmed, `img/1765029582797-087ea940e2ce.webp` and `img/1797197525565-e0f576ae943a.webp`, were removed from the repository, from `SOURCES.md` and from the sample data. The sample set now has 42 creators and 49 pictures.
- Every sample creator and sample work is marked "sample" on the page. Real creators are marked "creator".
- Sample songs are real CC0, CC BY or CC BY-SA recordings with credit lines, as in [0034](0034-sample-songs-real-cc.md). The invented sample creators did not make them.
- Real uploads are files from the creator, who confirms that the work is theirs. They are not listed in the Unsplash part of `SOURCES.md`.
- The `noindex` rule stays until the owner approves a public release.
- No domain was bought.

## Why

A public repository must only hold pictures with a clear owner and a licence that allows sharing. Removing the two drawings closes the open question in [0011](0011-licences-for-media.md).

## Open questions

- The owner still decides when search engines may list the site.
- Picture credits for sample works still come from Unsplash pages. Check each one again before a public launch.
