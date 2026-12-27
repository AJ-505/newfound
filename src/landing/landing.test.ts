import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'

const css = readFileSync(
  new URL('../styles/landing.css', import.meta.url),
  'utf8',
)

describe('landing layout guards', () => {
  test('the landing root clips sideways overflow', () => {
    expect(css).toMatch(/\.landing\s*\{[^}]*overflow-x:\s*clip/s)
  })

  test('the hero title and section headings keep loose letter spacing', () => {
    const title = /\.landing-title\s*\{([^}]*)\}/s.exec(css)?.[1] ?? ''
    const heading = /\.landing-h2\s*\{([^}]*)\}/s.exec(css)?.[1] ?? ''
    for (const block of [title, heading]) {
      const spacing = /letter-spacing:\s*(-?[\d.]+)em/.exec(block)?.[1]
      expect(Number(spacing)).toBeGreaterThanOrEqual(-0.02)
    }
  })

  test('the hero does not force a tall empty band on desktop', () => {
    expect(css).not.toMatch(/min-height:\s*92dvh/)
  })
})

describe('landing type on headings', () => {
  test('the hero title is not condensed and turns off ligatures', () => {
    const title = /\.landing-title\s*\{([^}]*)\}/s.exec(css)?.[1] ?? ''
    expect(title).toMatch(/font-stretch:\s*100%/)
    expect(title).toMatch(/font-variant-ligatures:\s*none/)
  })

  test('no eyebrow kicker markup is left on the landing page', () => {
    const page = readFileSync(
      new URL('./LandingPage.tsx', import.meta.url),
      'utf8',
    )
    expect(page).not.toContain('landing-kicker')
    expect(page).not.toContain('landing-panel-tag')
  })
})
