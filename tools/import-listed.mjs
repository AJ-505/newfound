#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { spawnSync } from 'node:child_process'

const FAMOUS = [
  'burna boy', 'wizkid', 'tems', 'rema', 'asake', 'theophilus sunday',
  'moses bliss', 'nathaniel bassey', 'dunsin oyekan', 'mercy chinwo', 'sinach',
]

function parseCsv(text) {
  const rows = []
  let row = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i += 1 } else quoted = false
      } else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') { row.push(cell); cell = '' }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = '' }
    else if (ch !== '\r') cell += ch
  }
  if (cell.length > 0 || row.length > 0) { row.push(cell); rows.push(row) }
  return rows.filter((r) => r.some((c) => c.trim() !== ''))
}

const urlsFrom = (value) =>
  (String(value ?? '').match(/https?:\/\/[^\s,;]+/g) ?? []).map((u) => u.replace(/[).]+$/, ''))

function sourceName(url) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '')
    const first = host.split('.')[0] ?? host
    return first ? first.charAt(0).toUpperCase() + first.slice(1) : host
  } catch { return '' }
}

function whyLine(row) {
  const hosts = []
  for (const url of urlsFrom(row.praise_urls)) {
    const name = sourceName(url)
    if (name && !hosts.includes(name)) hosts.push(name)
    if (hosts.length >= 2) break
  }
  if (hosts.length > 0) return `Praise from ${hosts.join(' and ')}.`
  const fallback = urlsFrom(row.source_url).map(sourceName).find(Boolean)
  if (fallback) return `Found through ${fallback}.`
  return 'Found on the web.'
}

function toItem(row, isStarFile) {
  const name = String(row.name ?? '').trim().replace(/\s+/g, ' ')
  const profileUrl = String(row.profile_url ?? '').trim()
  if (!name || !/^https?:\/\//.test(profileUrl)) return null
  const priority = Number.parseInt(String(row.priority ?? ''), 10)
  const key = name.toLowerCase()
  const star = isStarFile || FAMOUS.includes(key)
  const other = [...new Set(urlsFrom(row.other_urls))].filter((url) => url !== profileUrl).slice(0, 6)
  const item = {
    rank: star ? 0 : Number.isFinite(priority) ? priority : 9,
    star,
    priority: Number.isFinite(priority) ? priority : 9,
    name: name.slice(0, 120),
    artForm: String(row.art_form ?? '').trim().toLowerCase().slice(0, 40) || 'other',
    subGenre: String(row.sub_genre ?? '').trim().slice(0, 80),
    country: String(row.country ?? '').trim().slice(0, 80),
    city: String(row.city ?? '').trim().slice(0, 80),
    profileUrl: profileUrl.slice(0, 500),
    otherUrls: other.map((url) => url.slice(0, 500)),
    why: whyLine(row).slice(0, 220),
  }
  return item
}

function collect(paths) {
  const byName = new Map()
  let total = 0
  for (const path of paths) {
    const isStarFile = /\/stars\//.test(path) || basename(path).toLowerCase().includes('star')
    const table = parseCsv(readFileSync(path, 'utf8'))
    const header = table.shift().map((h) => h.trim())
    for (const cells of table) {
      total += 1
      const row = Object.fromEntries(header.map((h, i) => [h, cells[i] ?? '']))
      const item = toItem(row, isStarFile)
      if (!item) continue
      const key = item.name.toLowerCase()
      const before = byName.get(key)
      if (!before) { byName.set(key, item); continue }
      const better = item.star !== before.star ? item.star : item.priority < before.priority
      if (better) byName.set(key, item)
    }
  }
  const items = [...byName.values()].sort(
    (a, b) => a.rank - b.rank || a.name.localeCompare(b.name),
  )
  return { total, items }
}

const args = process.argv.slice(2)
const dry = args.includes('--dry-run')
const batchIndex = args.indexOf('--batch')
const batchSize = batchIndex >= 0 ? Number(args[batchIndex + 1]) : 80
const deployIndex = args.indexOf('--deployment')
const deployment =
  deployIndex >= 0
    ? args[deployIndex + 1]
    : process.env.CONVEX_DEPLOYMENT || 'famous-elephant-913'
const files = args.filter(
  (arg, i) =>
    !arg.startsWith('--') &&
    (batchIndex < 0 || i !== batchIndex + 1) &&
    (deployIndex < 0 || i !== deployIndex + 1),
)
if (files.length === 0) {
  console.error('usage: node tools/import-listed.mjs [--dry-run] [--batch N] <csv> [more csv...]')
  process.exit(1)
}
const { total, items } = collect(files)
console.log(`rows read: ${total}, with profile link after name dedupe: ${items.length}`)
if (dry) {
  console.log(JSON.stringify(items.slice(0, 5), null, 2))
  process.exit(0)
}
let inserted = 0
let updated = 0
let skipped = 0
const start = Date.now()
for (let offset = 0; offset < items.length; offset += batchSize) {
  const slice = items.slice(offset, offset + batchSize).map(({ star, priority, ...item }) => item)
  const payload = JSON.stringify({ items: slice, startAt: start + offset })
  const local = 'node_modules/.bin/convex'
  const command = existsSync(local) ? local : 'npx'
  const prefix = existsSync(local) ? [] : ['convex']
  const result = spawnSync(
    command,
    [...prefix, 'run', '--deployment', deployment, 'listed:importBatch', payload],
    { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' },
  )
  if (result.status !== 0) {
    console.error(`batch at ${offset} failed:`, result.stderr || result.stdout)
    process.exit(1)
  }
  let counts = { inserted: 0, updated: 0, skipped: slice.length }
  try {
    const parsed = JSON.parse(result.stdout.trim().replace(/^[^{]*/, ''))
    counts = parsed
  } catch {
    const match = result.stdout.match(/\{[\s\S]*\}/)
    if (match) counts = JSON.parse(match[0])
  }
  inserted += counts.inserted ?? 0
  updated += counts.updated ?? 0
  skipped += counts.skipped ?? 0
  console.log(
    `batch ${Math.floor(offset / batchSize) + 1}: +${counts.inserted ?? 0} inserted, ${counts.updated ?? 0} updated, ${counts.skipped ?? 0} skipped`,
  )
}
console.log(`done: ${inserted} inserted, ${updated} updated, ${skipped} skipped`)
