import assert from 'node:assert/strict'
import { test } from 'node:test'
import { moreFrom, notIn } from './makers.ts'
import type { Maker } from './makers.ts'

const maker = (themes: string[], plugins: string[]) =>
  ({
    login: 'someone',
    name: null,
    themes: themes.map((slug) => ({ slug })),
    plugins: plugins.map((id) => ({ id })),
  }) as unknown as Maker
const shown = (more: ReturnType<typeof moreFrom>) =>
  more && [more.themes.map((t) => t.slug), more.plugins.map((p) => p.id)]

test('a theme brings its maker’s other themes first, then plugins', () => {
  const work = { theme: 'a' }
  assert.deepEqual(
    shown(moreFrom(maker(['a', 'b', 'c', 'd', 'e'], ['p']), work)),
    [['b', 'c', 'd'], []],
  )
  assert.deepEqual(shown(moreFrom(maker(['a', 'b'], ['p', 'q', 'r']), work)), [
    ['b'],
    ['p', 'q'],
  ])
})

test('a plugin brings its maker’s other plugins first, then themes', () => {
  assert.deepEqual(
    shown(moreFrom(maker(['a', 'b', 'c'], ['p', 'q']), { plugin: 'p' })),
    [['a', 'b'], ['q']],
  )
})

test('nothing for a maker’s only work, or without a maker', () => {
  assert.equal(moreFrom(maker(['a'], []), { theme: 'a' }), null)
  assert.equal(moreFrom(null, { plugin: 'p' }), null)
})

test('what’s shown as the maker’s isn’t shown again as similar', () => {
  const more = moreFrom(maker([], ['p', 'q']), { plugin: 'p' })
  const like = maker([], ['q', 'x']).plugins
  assert.deepEqual(
    notIn(like, more).map((p) => p.id),
    ['x'],
  )
})
