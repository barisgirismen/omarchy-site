import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  EMPTY_QUERY,
  SHARDS,
  decodeList,
  encodeList,
  pluginHref,
  queryPlugins,
  readQuery,
  shardOf,
  similarPlugins,
  thumbUrl,
  writeQuery,
} from './plugin-catalogue.ts'
import type { PluginRecord } from './plugin-catalogue.ts'

const plugin = (
  id: string,
  extra: Partial<PluginRecord> = {},
): PluginRecord => ({
  id,
  name: id,
  category: 'Widgets',
  ...extra,
})

const records: Array<PluginRecord> = [
  plugin('a.spotify', {
    name: 'Spotify Bar',
    description: 'Now playing in the bar',
    author: 'Ann',
    kind: 'Bar widget',
    tags: ['media', 'bar'],
    stars: 5,
    verified: true,
    command: 'omarchy plugin add https://github.com/ann/spotify.git --enable',
    preview: '1-ann-spotify',
    addedAt: '2026-01-01',
  }),
  plugin('b.music', {
    name: 'Music',
    description: 'Controls for spotify and others',
    kind: 'Panel',
    tags: ['media'],
    stars: 9,
    addedAt: '2026-03-01',
  }),
  plugin('c.clock', {
    name: 'Clock',
    category: 'System',
    kind: 'Bar widget',
    stars: 1,
    thumb: '/images/plugins/c.clock.webp',
  }),
  plugin('omarchy.battery', {
    name: 'Battery',
    category: 'Bar widgets',
    builtIn: true,
    command: 'omarchy plugin enable omarchy.battery',
  }),
]

test('the list survives its trip through the encoding', () => {
  const list = decodeList(JSON.parse(JSON.stringify(encodeList(records, null))))
  assert.equal(list.length, 4)
  assert.deepEqual(list[0], {
    id: 'a.spotify',
    name: 'Spotify Bar',
    description: 'Now playing in the bar',
    author: 'Ann',
    category: 'Widgets',
    kind: 'Bar widget',
    tags: ['media', 'bar'],
    stars: 5,
    verified: true,
    builtIn: false,
    installable: true,
    suite: false,
    addedAt: '2026-01-01',
    updatedAt: null,
    thumb:
      'https://plugins.omarchy.org/assets/img/plugins/1-ann-spotify-card.webp',
    accent: null,
    initials: null,
  })
  assert.equal(list[2].thumb, '/images/plugins/c.clock.webp')
  assert.equal(list[3].author, 'Omarchy')
  assert.equal(list[3].installable, false)
})

test('a search puts plugins named after it first, and every term must match', () => {
  const all = decodeList(encodeList(records, null))
  const found = queryPlugins(all, { ...EMPTY_QUERY, q: 'spotify' })
  // Music has more stars, but Spotify Bar is named after the search.
  assert.deepEqual(
    found.items.map((p) => p.id),
    ['a.spotify', 'b.music'],
  )
  const none = queryPlugins(all, { ...EMPTY_QUERY, q: 'spotify clock' })
  assert.equal(none.items.length, 0)
})

test('collections and filters, and the counts Refine shows', () => {
  const all = decodeList(encodeList(records, null))
  const media = queryPlugins(all, { ...EMPTY_QUERY, tag: 'media' })
  assert.deepEqual(
    media.items.map((p) => p.id),
    ['b.music', 'a.spotify'],
  )
  // The tag's own counts ignore the tag, so the others stay choosable.
  assert.deepEqual(media.facets.tags, [
    ['media', 2],
    ['bar', 1],
  ])
  assert.equal(media.facets.verified, 1)
  assert.deepEqual(media.facets.kinds, { plugin: 2, suite: 0 })
  const builtIn = queryPlugins(all, { ...EMPTY_QUERY, category: 'built-in' })
  assert.deepEqual(
    builtIn.items.map((p) => p.id),
    ['omarchy.battery'],
  )
  const system = queryPlugins(all, { ...EMPTY_QUERY, category: 'system' })
  assert.deepEqual(
    system.items.map((p) => p.id),
    ['c.clock'],
  )
  const newest = queryPlugins(all, { ...EMPTY_QUERY, sort: 'newest' })
  assert.equal(newest.items[0].id, 'b.music')
})

test('the address keeps only what differs from the defaults', () => {
  const query = {
    ...EMPTY_QUERY,
    q: 'bar',
    category: 'widgets',
    tag: 'media',
    verified: true,
    sort: 'name' as const,
  }
  assert.equal(
    writeQuery(query),
    '?q=bar&category=widgets&sort=name&tag=media&verified=1',
  )
  assert.deepEqual(readQuery(writeQuery(query)), query)
  assert.equal(writeQuery(EMPTY_QUERY), '')
  assert.deepEqual(readQuery('?sort=nonsense&kind=other'), EMPTY_QUERY)
})

test('similar plugins share a category, then the rarer tags', () => {
  const all = decodeList(encodeList(records, null))
  const spotify = all.find((p) => p.id === 'a.spotify')!
  assert.deepEqual(
    similarPlugins(spotify, all).map((p) => p.id),
    ['b.music'],
  )
})

test('every plugin lands in one of the shards, the same way each time', () => {
  const seen = new Set(records.map((p) => shardOf(p.id)))
  for (const shard of seen) assert.match(shard, /^[0-9a-f]{2}$/)
  assert.ok([...seen].every((s) => parseInt(s, 16) < SHARDS))
  assert.equal(shardOf('a.spotify'), shardOf('a.spotify'))
})

test('built-in and featured plugins have pages of their own', () => {
  assert.equal(
    pluginHref({ id: 'omarchy.battery', builtIn: true }),
    '/plugins/omarchy.battery/',
  )
  assert.equal(pluginHref({ id: 'a.spotify' }), '/plugins/view/?id=a.spotify')
  assert.equal(thumbUrl(plugin('x')), null)
})
