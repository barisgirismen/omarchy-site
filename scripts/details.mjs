// Writes what the PR panel shows when a PR is opened (its description, files
// and commits), one file per PR, for a static copy of the site: the lab
// answers these from GitHub as they're asked for, a static copy can't.
//
//   GH_TOKEN=… node details.mjs <state.json> <out dir>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [statePath, out] = process.argv.slice(2)
const state = JSON.parse(readFileSync(statePath, 'utf8'))
const api = async (path, accept = 'application/vnd.github+json') => {
  const res = await fetch(`https://api.github.com/${path}`, {
    headers: { Accept: accept, Authorization: `Bearer ${process.env.GH_TOKEN}` },
  })
  if (!res.ok) throw new Error(`${path}: ${res.status}`)
  return res.json()
}
const all = async (path) => {
  const rows = []
  for (let page = 1; ; page++) {
    const batch = await api(`${path}?per_page=100&page=${page}`)
    rows.push(...batch)
    if (batch.length < 100) return rows
  }
}

mkdirSync(out, { recursive: true })
const queue = [...state.prs]
let written = 0
const missed = []
const work = async () => {
  for (let pr = queue.shift(); pr; pr = queue.shift()) {
    const path = `repos/${pr.repo ?? state.repo}/pulls/${pr.number}`
    try {
      const [pull, files, commits] = await Promise.all([
        api(path, 'application/vnd.github.full+json'),
        all(`${path}/files`),
        all(`${path}/commits`),
      ])
      const details = {
        // The commit in the state, so the panel doesn't ask again.
        headSha: pr.headSha,
        bodyHtml: pull.body_html || '',
        files: files.map((f) => ({ path: f.filename, additions: f.additions, deletions: f.deletions })),
        commits: commits.map((c) => ({ sha: c.sha, message: c.commit.message.split('\n')[0] })),
      }
      writeFileSync(join(out, `${pr.number}.json`), JSON.stringify(details))
      written++
    } catch (error) {
      missed.push(`#${pr.number} (${error.message})`)
    }
  }
}
await Promise.all(Array.from({ length: 6 }, work))
console.log(`PR details: ${written} of ${state.prs.length}${missed.length ? `, missing ${missed.join(', ')}` : ''}`)
