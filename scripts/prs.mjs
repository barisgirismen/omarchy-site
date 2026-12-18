// Lists the PRs to combine, as the lab does (src/github.mjs): every open PR
// on this repo, then the named PRs on another (lab/upstream.json) that are
// still open, each shaped like a lab row. Writes them to the file named by
// the first argument, and prints their numbers in order, for compose.mjs.
//
//   GH_TOKEN=… node prs.mjs <out.json>
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const tools = join(dirname(fileURLToPath(import.meta.url)), '..')
const repo = process.env.GITHUB_REPOSITORY
const headers = {
  Accept: 'application/vnd.github+json',
  Authorization: `Bearer ${process.env.GH_TOKEN}`,
}
const api = async (path) => {
  const res = await fetch(`https://api.github.com/${path}`, { headers })
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`)
  return res.json()
}

const row = (p, extra = {}) => ({
  number: p.number,
  title: p.title,
  url: p.html_url,
  author: p.user?.login,
  draft: p.draft,
  head: p.head.ref,
  headSha: p.head.sha,
  base: p.base.ref,
  createdAt: p.created_at,
  updatedAt: p.updated_at,
  additions: p.additions ?? null,
  deletions: p.deletions ?? null,
  changedFiles: p.changed_files ?? null,
  ...extra,
})

const open = []
for (let page = 1; ; page++) {
  const batch = await api(`repos/${repo}/pulls?state=open&per_page=100&page=${page}`)
  open.push(...batch)
  if (batch.length < 100) break
}
// Only the repository owner's: the combined site is built from these PRs'
// code with a token that can push, so a stranger's PR isn't run.
const owner = repo.split('/')[0]
const own = open
  .filter((p) => p.user?.login === owner)
  .map((p) => row(p))
  .sort((a, b) => a.number - b.number)
// A PR whose base is another PR's branch is stacked on it.
const byHead = new Map(own.map((p) => [p.head, p.number]))
for (const p of own) p.parent = byHead.get(p.base) ?? null

const upstream = JSON.parse(readFileSync(join(tools, 'lab', 'upstream.json'), 'utf8'))
const theirs = []
for (const n of upstream.prs) {
  const p = await api(`repos/${upstream.repo}/pulls/${n}`)
  if (p.state === 'open') theirs.push(row(p, { parent: null, repo: upstream.repo, upstream: true }))
}

const prs = [...own, ...theirs]
writeFileSync(process.argv[2], JSON.stringify(prs, null, 2))
console.log(prs.map((p) => p.number).join(' '))
