// Merges every open PR onto master, in the lab's order, into the branch
// checked out now, with the lab's saved conflict fixes (resolutions/, git
// rerere records, and resolutions/deleted.txt for modify/delete clashes).
// A PR that still clashes is left out and listed. Writes what happened to
// the file named by the first argument.
//
//   node compose.mjs <out.json> <pr> <pr>...
//
// Run from the site's checkout, with the PRs fetched as refs/pr/<n> and
// .git/rr-cache holding the resolutions (combined.yml does both).
import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, matchesGlob } from 'node:path'
import { fileURLToPath } from 'node:url'

const tools = join(dirname(fileURLToPath(import.meta.url)), '..')
const [out, ...numbers] = process.argv.slice(2)

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const tryGit = (...args) => spawnSync('git', args, { encoding: 'utf8' })

const deletions = (() => {
  try {
    return readFileSync(join(tools, 'resolutions', 'deleted.txt'), 'utf8')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'))
  } catch {
    return []
  }
})()

/** Paths one side deleted and the other edited, removed where the lab says
 *  so: rerere can't remember those clashes. */
function applySavedDeletions() {
  const stages = new Map()
  for (const line of git('ls-files', '-u').split('\n')) {
    const m = line.match(/^\d+ [0-9a-f]+ (\d)\t(.+)$/)
    if (!m) continue
    if (!stages.has(m[2])) stages.set(m[2], new Set())
    stages.get(m[2]).add(m[1])
  }
  const gone = [...stages]
    .filter(([, s]) => !(s.has('2') && s.has('3')))
    .map(([path]) => path)
    .filter((path) => deletions.some((glob) => matchesGlob(path, glob)))
  if (gone.length) git('rm', '-q', '--', ...gone)
}

const applied = []
const skipped = {}
const resolved = {}
for (const n of numbers) {
  const merge = tryGit('merge', '--no-ff', '--no-edit', '-m', `combined: #${n}`, `refs/pr/${n}`)
  if (merge.status === 0) {
    applied.push(Number(n))
    continue
  }
  const clashed = git('diff', '--name-only', '--diff-filter=U').split('\n').filter(Boolean)
  applySavedDeletions()
  const left = git('diff', '--name-only', '--diff-filter=U').split('\n').filter(Boolean)
  if (left.length) {
    tryGit('rerere', 'clear')
    tryGit('merge', '--abort')
    skipped[n] = { reason: 'conflict', files: left }
    console.log(`#${n}: left out, clashes in ${left.join(', ')}`)
    continue
  }
  git('commit', '-q', '--no-edit', '--no-verify')
  applied.push(Number(n))
  resolved[n] = clashed
  console.log(`#${n}: merged with a saved fix`)
}
writeFileSync(out, JSON.stringify({ commit: git('rev-parse', 'HEAD'), applied, skipped, resolved }, null, 2))
console.log(`${applied.length} of ${numbers.length} merged`)
