import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const MONEY_WORD = '\\w*(?:amount|fee|price|refunded|kobo|naira)\\w*'
const NUMBER_MONEY = new RegExp(
  `\\b${MONEY_WORD}\\??:\\s*(?:number\\b|v\\.(?:optional\\()?(?:v\\.)?(?:number|float64)\\()`,
  'i',
)
const SECOND_PARSER = new RegExp(
  `(?:\\bNumber|parseFloat|parseInt)\\([^)]*${MONEY_WORD}`,
  'i',
)

const files = ['convex', 'src'].flatMap((folder) =>
  readdirSync(join(root, folder), { recursive: true })
    .filter((name) => /\.tsx?$/.test(name) && !name.includes('_generated'))
    .map((name) => join(folder, name)),
)

const problems = files.flatMap((file) =>
  readFileSync(join(root, file), 'utf8')
    .split('\n')
    .flatMap((line, index) =>
      NUMBER_MONEY.test(line) || SECOND_PARSER.test(line)
        ? [`${file}:${index + 1} ${line.trim()}`]
        : [],
    ),
)

if (problems.length > 0) {
  console.error('Money must be Kobo from convex/money.ts:')
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`Money check passed for ${files.length} files`)
