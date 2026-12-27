import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'

const sources = readFileSync(new URL('../SOURCES.md', import.meta.url), 'utf8')

function soundRows() {
  const section = sources.split('## Sound')[1]?.split('\n## ')[0] ?? ''
  return section
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('| `audio/'))
    .map((line) =>
      line
        .split('|')
        .slice(1, -1)
        .map((cell) => cell.trim()),
    )
}

describe('Sound section licences', () => {
  test('every audio row has an allowed licence, a source link and a licence link', () => {
    const rows = soundRows()
    expect(rows.length).toBeGreaterThan(0)
    for (const cells of rows) {
      expect(cells.length).toBeGreaterThanOrEqual(7)
      const [, , , , source = '', licence = ''] = cells
      expect(source, `source for ${cells[0]}`).toMatch(/^https:\/\//)
      expect(licence, `licence format for ${cells[0]}`).toMatch(
        /^(?:CC0 1\.0, https:\/\/creativecommons\.org\/publicdomain\/zero\/1\.0\/|CC BY(?:-SA)? \d\.\d, https:\/\/creativecommons\.org\/licenses\/[a-z-]+\/\d\.\d\/)$/,
      )
      expect(licence, `forbidden licence for ${cells[0]}`).not.toMatch(
        /\b(?:NC|ND|NonCommercial|NoDerivatives)\b/i,
      )
    }
  })
})
