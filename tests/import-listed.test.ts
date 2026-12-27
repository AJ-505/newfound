import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'

describe('import-listed ranking', () => {
  test('star rows rank before rising, and rising before priority 1', () => {
    const dir = mkdtempSync(join(tmpdir(), 'listed-'))
    const file = join(dir, 'gospel.csv')
    writeFileSync(
      file,
      [
        'name,profile_url,priority,art_form,sub_genre,country,city,praise_urls,other_urls,source_url',
        'One Priority,https://example.com/1,1,music,gospel,Nigeria,Lagos,,,',
        'Rising Act,https://example.com/2,rising,music,gospel,Nigeria,Lagos,,,',
        'Star Act,https://example.com/3,star,music,gospel,Nigeria,Lagos,,,',
        'Moses Bliss,https://example.com/4,4,music,gospel,Nigeria,Abuja,,,',
      ].join('\n'),
    )
    const output = execFileSync(
      process.execPath,
      ['tools/import-listed.mjs', '--dry-run', file],
      { encoding: 'utf8' },
    )
    const preview = JSON.parse(output.slice(output.indexOf('[')))
    expect(preview.map((item: { name: string }) => item.name)).toEqual([
      'Moses Bliss',
      'Star Act',
      'Rising Act',
      'One Priority',
    ])
    expect(preview.map((item: { rank: number }) => item.rank)).toEqual([
      0, 0, 0.5, 1,
    ])
  })
})
