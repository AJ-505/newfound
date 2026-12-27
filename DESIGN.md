# Design

The design contract for Newfound. Read it before any UI change. It replaces the black and gold glass direction in [decision 0006](docs/decisions/0006-black-and-gold-glass-design.md) with [decision 0031](docs/decisions/0031-light-editorial-gallery-design.md).

## Contract

- Product: Newfound, a place where people discover African creators and their work, and creators publish and earn through the studio.
- Character: gallery wall, paper, quiet.
- World: a printed exhibition catalogue.
- Lingual: the recent.design editorial gallery, adapted to a discovery app.
- Rich moment: the work itself, above all the lead row of large pictures.
- Motion: quiet and physical. 120ms for color and press, 180 to 280ms for reveals, a 0.28s entrance curve for floating surfaces. Only opacity, transform and color animate.
- Avoid: gold glass, glows, gradient text, serif display type, pill-shaped everything, dark chrome.

## Locked values

Tokens live in `src/styles/app.css` and are the only source.

| Token | Value | Use |
| --- | --- | --- |
| `--ink-0` | `#ffffff` | page canvas |
| `--ink-1` | `#fafafa` | faint surface |
| `--ink-2` | `#f5f5f5` | media placeholder, quiet fill |
| `--ink-3` | `#efefef` | chips, inactive pills |
| `--line` | `#ebebeb` | dividers, hairlines |
| `--line-strong` | `#d8d8d8` | field borders |
| `--text` | `#0b0b0b` | ink and the single accent |
| `--soft` | `#555555` | body copy |
| `--quiet` | `#838383` | meta, captions |
| `--faint` | `#bbbbbb` | footer, hints |
| `--picture` | `8px` | pictures and cards |
| `--panel` | `12px` | panels, dialogs, player |
| `--settle` | `cubic-bezier(.2, 0, 0, 1)` | the house curve |
| `--enter` | `cubic-bezier(.16, 1, .3, 1)` | entrances |

Type is Inter Tight everywhere. Weights are 400 and 500 only. UI text is 13px, body 14px, page title 22px, section title 15px, card title 13px.

## Rules

- The work is the only large thing on screen. Chrome stays small and monochrome.
- Attribution sits with the work: creator name under the picture, avatar beside it.
- Every surface is flat paper with a hairline border. Shadows belong only to floating surfaces: dialogs, the player, the queue.
- One accent: near-black. No second color. The pictures bring the color.
- Interactive things respond on hover, press and focus. Press is `scale(.97)`. Nothing animates layout.
- Honor `prefers-reduced-motion` and `prefers-reduced-transparency`.
- Pictures load with explicit dimensions, async decode, lazy below the fold, and high priority only for the first two lead pictures.
