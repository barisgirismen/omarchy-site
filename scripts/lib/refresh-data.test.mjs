import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'

test('an incomplete catalog is refused before any file changes', () => {
  const flags = ['--permission', '--allow-fs-read=*', '--input-type=module']
  for (const plugins of [[], [{ id: 'p', name: 'P' }, { id: 'q' }]]) {
    const script = `
      globalThis.fetch = async () => Response.json({ plugins: ${JSON.stringify(plugins)} })
      await import('./scripts/refresh-data.mjs')
    `
    const run = spawnSync(process.execPath, [...flags, '-e', script], {
      cwd: new URL('../../', import.meta.url),
      encoding: 'utf8',
    })
    assert.equal(run.status, 1)
    assert.match(run.stderr, /plugins: received [01], previously \d+/)
  }
})
