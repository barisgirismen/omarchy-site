import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

test('an incomplete catalogue cannot replace plugins or prune featured images', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'refresh-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const file = (name) => path.join(dir, name)
  await mkdir(file('scripts'))
  await mkdir(file('src/data'), { recursive: true })
  await mkdir(file('public/images/plugins'), { recursive: true })
  for (const name of ['node_modules', 'scripts/lib', 'src/lib'])
    await symlink(new URL(`../../${name}`, import.meta.url), file(name), 'dir')
  await copyFile(
    new URL('../refresh-data.mjs', import.meta.url),
    file('scripts/refresh-data.mjs'),
  )
  const snapshot = file('src/data/plugins.json')
  const thumb = file('public/images/plugins/old.webp')
  const previous = JSON.stringify({ plugins: [{}, {}, {}] })
  await writeFile(snapshot, previous)
  await writeFile(thumb, 'old')
  for (const catalog of [
    {},
    { plugins: [] },
    { plugins: [{ id: 'p', name: 'P' }, { id: 'q' }] },
  ]) {
    const run = spawnSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        `
      globalThis.fetch = async () => Response.json(${JSON.stringify(catalog)})
      await import('./scripts/refresh-data.mjs')
    `,
      ],
      { cwd: dir, encoding: 'utf8' },
    )
    assert.equal(run.status, 1)
    assert.match(run.stderr, /plugins: received [01], previously 3/)
    assert.equal(await readFile(snapshot, 'utf8'), previous)
    assert.equal(await readFile(thumb, 'utf8'), 'old')
  }
})
