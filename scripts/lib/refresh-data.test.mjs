import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'

test('an incomplete catalog stops the refresh before any write', () => {
  for (const [input, expected] of [
    ['[]', /plugins: received 0,/],
    [
      '[{ id: "p", name: "P", repo: "https://github.com/p/p" }, { id: "q" }]',
      /plugins: received 1,/,
    ],
    ['plugins', /featured thumbnails: received 0,/],
  ]) {
    const script = `
      import { readFileSync } from 'node:fs'
      const { plugins } = JSON.parse(readFileSync('src/data/plugins.json'))
      globalThis.fetch = async () => Response.json({ plugins: ${input} })
      await import('./scripts/refresh-data.mjs')
    `
    const run = spawnSync(
      process.execPath,
      [
        '--permission',
        '--allow-fs-read=*',
        '--input-type=module',
        '-e',
        script,
      ],
      { cwd: new URL('../../', import.meta.url), encoding: 'utf8' },
    )
    assert.equal(run.status, 1)
    assert.match(run.stderr, expected)
  }
})
