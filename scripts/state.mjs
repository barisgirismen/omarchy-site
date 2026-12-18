// Writes the PR panel's state as the lab would answer /__lab/api/state, for
// a static copy of the site: every PR, which were combined, and the lab's
// labels and places. The panel shows it read-only (window.__omarchyLabStatic).
//
//   node state.mjs <prs.json> <composed.json> <out>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const tools = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
const [prsPath, composedPath, out] = process.argv.slice(2)
const prs = read(prsPath)
const composed = read(composedPath)
const { categories, verdicts } = read(join(tools, 'lab', 'static.json'))
const idle = { phase: 'idle', message: '' }

mkdirSync(dirname(out), { recursive: true })
writeFileSync(
  out,
  JSON.stringify({
    repo: process.env.GITHUB_REPOSITORY,
    siteUrl: process.env.SITE_URL ?? '',
    job: idle,
    background: idle,
    error: null,
    commit: composed.commit,
    ready: true,
    own: false,
    selected: prs.map((p) => p.number),
    applied: composed.applied,
    auto: [],
    skipped: composed.skipped,
    resolved: composed.resolved,
    prs,
    where: read(join(tools, 'lab', 'where.json')),
    labels: read(join(tools, 'lab', 'labels.json')),
    comparing: null,
    categories,
    verdicts,
    reviews: {},
  }),
)
