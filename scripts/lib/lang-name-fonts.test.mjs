import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fontFilesFor } from '../../src/lib/font-subsets.ts'
import { vietnameseFaces } from '../lang-name-fonts.mjs'

test('the Vietnamese edition draws all its letters from its own files', () => {
  const css = readFileSync(
    new URL('../../src/styles.css', import.meta.url),
    'utf8',
  )
  assert.deepEqual(
    fontFilesFor(css + vietnameseFaces(), 'ăđơưếộ', [
      'Geist Variable',
      'JetBrains Mono Variable',
    ]),
    [
      'geist-vietnamese-wght-normal.woff2',
      'jetbrains-mono-vietnamese-wght-normal.woff2',
    ],
  )
})
