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

// Each PR's category and verdict, as the lab's reviews give them
// (src/reviews.mjs): the saved ones, or a category guessed from the title.
function guessCategory(title) {
  const t = title.toLowerCase()
  if (/\b(kb|faster|preload|download|lazy|load (one|the first)|bytes?)\b/.test(t)) return 'perf'
  if (/\b(contrast|keyboard|focus|screen reader|aria|a11y)\b/.test(t)) return 'a11y'
  if (/\btests?\b/.test(t)) return 'tests'
  if (/\b(blink|first paint|steady|keep|fix|from the page|with the page|before)\b/.test(t)) return 'bug'
  if (/\b(search|add|show)\b/.test(t)) return 'feature'
  return 'design'
}
const saved = read(join(tools, 'lab', 'reviews.json'))
const reviews = Object.fromEntries(
  prs.map((pr) => {
    const review = saved[pr.number] || {}
    return [
      pr.number,
      {
        category: review.category || guessCategory(pr.title),
        guessed: !review.category,
        verdict: review.verdict || null,
        notes: review.notes || '',
        reviewedSha: review.reviewedSha || null,
        updatedAt: review.updatedAt || null,
        stale: !!(review.verdict && review.reviewedSha && review.reviewedSha !== pr.headSha),
      },
    ]
  }),
)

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
    // compose.mjs lists the files; the panel also wants the PRs they clash
    // with, which aren't worked out here.
    resolved: Object.fromEntries(
      Object.entries(composed.resolved).map(([n, files]) => [n, { files, with: [] }]),
    ),
    prs,
    where: read(join(tools, 'lab', 'where.json')),
    labels: read(join(tools, 'lab', 'labels.json')),
    comparing: null,
    categories,
    verdicts,
    reviews,
  }),
)
