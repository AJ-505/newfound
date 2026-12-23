import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const problems = []

const sources = readFileSync(join(root, 'SOURCES.md'), 'utf8')
const listed = new Set(
  [...sources.matchAll(/\| `((?:img|audio|fonts)\/[^`]+)`/g)].map(
    (match) => match[1],
  ),
)

function filesUnder(folder) {
  const full = join(root, 'public', folder)
  if (!existsSync(full)) return []
  const out = []
  for (const entry of readdirSync(full, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      out.push(
        ...readdirSync(join(full, entry.name)).map(
          (name) => `${folder}/${entry.name}/${name}`,
        ),
      )
    } else {
      out.push(`${folder}/${entry.name}`)
    }
  }
  return out
}

const onDisk = new Set(
  ['img', 'audio', 'fonts'].flatMap((folder) => filesUnder(folder)),
)

for (const file of onDisk) {
  if (!listed.has(file)) problems.push(`not in SOURCES.md: ${file}`)
}
for (const file of listed) {
  if (!onDisk.has(file)) problems.push(`listed but missing: ${file}`)
}

const creators = JSON.parse(
  readFileSync(join(root, 'src/catalogue/sample-creators.json'), 'utf8'),
)
const used = new Set()
for (const creator of creators) {
  for (const work of creator.works) {
    const image = (work.image ?? '').replace(/^\//, '')
    if (!image) problems.push(`work has no picture: ${work.id}`)
    else if (!used.has(image)) used.add(image)
    if (!image || !existsSync(join(root, 'public', image))) {
      problems.push(`missing work picture: ${work.id} ${image}`)
    }
    if (work.audio) {
      const audio = work.audio.replace(/^\//, '')
      used.add(audio)
    }
  }
}
for (const file of filesUnder('img')) {
  if (!used.has(file)) problems.push(`picture not used by a work: ${file}`)
}
for (const file of filesUnder('audio')) {
  if (!used.has(file)) problems.push(`sound not used by a work: ${file}`)
}

const css = readFileSync(join(root, 'src/styles/app.css'), 'utf8')
for (const match of css.matchAll(/url\(\/?fonts\/([^)]+)\)/g)) {
  const file = `fonts/${match[1]}`
  if (!onDisk.has(file)) problems.push(`font in CSS is missing: ${file}`)
}

for (const licence of [
  'public/licences/inter-tight-OFL.txt',
  'public/licences/noto-serif-display-OFL.txt',
  'public/licences/phosphor-icons-MIT.txt',
]) {
  if (!existsSync(join(root, licence))) {
    problems.push(`licence file is missing: ${licence}`)
  }
}

if (problems.length > 0) {
  for (const problem of problems) console.error(`media: ${problem}`)
  process.exit(1)
}
console.log(
  `media: ${listed.size} listed assets match public files and ${creators.length} sample creators`,
)
