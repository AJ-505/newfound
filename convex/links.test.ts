import { describe, expect, test } from 'vitest'
import { cleanLink, cleanLinks, linkKindOf, mergeLinks } from './links'

describe('profile links', () => {
  test('cleanLink tidies a full URL', () => {
    expect(cleanLink('Example.COM/path/?b=2&utm_source=x&a=1#top')).toBe(
      'https://example.com/path/?a=1&b=2',
    )
    expect(cleanLink('https://example.com/')).toBe('https://example.com')
  })

  test('cleanLink refuses unsafe and private addresses', () => {
    for (const bad of [
      '',
      'ftp://example.com',
      'javascript:alert(1)',
      'http://localhost/x',
      'http://127.0.0.1',
      'http://192.168.1.2',
      'http://10.0.0.5',
      'http://[::1]',
      ['https://user', ':pass@example.com'].join(''),
      `https://example.com/${'a'.repeat(300)}`,
      'not-a-host',
    ]) {
      expect(cleanLink(bad), bad).toBeNull()
    }
  })

  test('linkKindOf maps known hosts', () => {
    expect(linkKindOf('https://instagram.com/a')).toBe('instagram')
    expect(linkKindOf('https://x.com/a')).toBe('x')
    expect(linkKindOf('https://twitter.com/a')).toBe('x')
    expect(linkKindOf('https://audiomack.com/a')).toBe('audiomack')
    expect(linkKindOf('https://open.spotify.com/a')).toBe('spotify')
    expect(linkKindOf('https://www.behance.net/a')).toBe('behance')
    expect(linkKindOf('https://example.com/a')).toBe('site')
  })

  test('cleanLinks dedupes, ignores a wrong kind, and enforces limits', () => {
    expect(
      cleanLinks([
        { kind: 'site', url: 'https://instagram.com/a' },
        { kind: 'x', url: 'https://instagram.com/a#top' },
      ]),
    ).toEqual([{ kind: 'instagram', url: 'https://instagram.com/a' }])
    expect(() => cleanLinks([{ kind: 'site', url: 'javascript:1' }])).toThrow(
      'Add links that start with https://',
    )
    const nine = Array.from({ length: 9 }, (_, index) => ({
      kind: 'site',
      url: `https://example.com/${index}`,
    }))
    expect(() => cleanLinks(nine)).toThrow('Add up to 8 links')
  })

  test('mergeLinks keeps order, dedupes, and caps at 8', () => {
    const merged = mergeLinks(
      [{ kind: 'site', url: 'https://example.com/a' }],
      [
        { kind: 'site', url: 'https://example.com/a' },
        { kind: 'site', url: 'https://example.com/b' },
        ...Array.from({ length: 8 }, (_, index) => ({
          kind: 'site' as const,
          url: `https://example.com/${index + 3}`,
        })),
      ],
    )
    expect(merged).toHaveLength(8)
    expect(merged[0]?.url).toBe('https://example.com/a')
    expect(merged[1]?.url).toBe('https://example.com/b')
  })
})
