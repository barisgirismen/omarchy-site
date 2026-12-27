import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  EMPTY_QUERY,
  SHARDS,
  decodeList,
  encodeList,
  makerName,
  pageShardOf,
  pluginHref,
  pluginPaths,
  queryPlugins,
  readQuery,
  shardOf,
  similarPlugins,
  thumbUrl,
  toEntry,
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
    credit: null,
    category: 'Widgets',
    kind: 'Bar widget',
    tags: ['media', 'bar'],
    stars: 5,
    verified: true,
    builtIn: false,
    installable: true,
    addedAt: '2026-01-01',
    updatedAt: null,
    thumb:
      'https://plugins.omarchy.org/assets/img/plugins/1-ann-spotify-card.webp',
    accent: null,
    initials: null,
    views: 0,
    copies: 0,
    hearts: 0,
    path: 'a.spotify',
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
  assert.deepEqual(readQuery('?sort=nonsense'), EMPTY_QUERY)
  assert.deepEqual(readQuery('?category=nonsense'), EMPTY_QUERY)
})

test('similar plugins share a category, then the rarer tags', () => {
  const all = decodeList(encodeList(records, null))
  const spotify = all.find((p) => p.id === 'a.spotify')!
  assert.deepEqual(
    similarPlugins(spotify, all).map((p) => p.id),
    ['b.music'],
  )
})

test('a shared ranking leaves out just the requested plugin, even in a tie', () => {
  const all = ['a', 'b', 'c', 'd'].map((id) => toEntry(plugin(id)))
  const ids = (index: number, count = 2) =>
    similarPlugins(all[index], all, count).map((p) => p.id)
  assert.deepEqual(ids(0), ['b', 'c'])
  assert.deepEqual(ids(1), ['a', 'c'])
  assert.deepEqual(ids(3), ['a', 'b'])
  assert.deepEqual(ids(0, 3), ['b', 'c', 'd'])
})

test('every plugin lands in one of the shards, the same way each time', () => {
  const seen = new Set(records.map((p) => shardOf(p.id)))
  for (const shard of seen) assert.match(shard, /^[0-9a-f]{2}$/)
  assert.ok([...seen].every((s) => parseInt(s, 16) < SHARDS))
  // The Worker and older pages still look up this plugin in 38.json.
  assert.equal(shardOf('letsfg/flights'), '38')
  assert.equal(pageShardOf('letsfg/flights'), 184)
})

test('a plugin lives at its owner and its name', () => {
  const paths = pluginPaths([
    { id: 'omarchy.battery', name: 'Battery', builtIn: true },
    {
      id: 'io.github.letsfg.flights',
      name: 'LetsFG Flights',
      repo: 'https://github.com/LetsFG/omarchy-flights',
      addedAt: '2026-01-01',
    },
    {
      id: 'io.github.letsfg.flights2',
      name: 'Flights!',
      repo: 'https://github.com/LetsFG/flights-two',
      addedAt: '2026-02-01',
    },
    { id: 'a.café', name: 'Café Bar', repo: 'https://github.com/ann/cafe' },
  ])
  assert.equal(paths.get('omarchy.battery'), 'omarchy/battery')
  assert.equal(paths.get('io.github.letsfg.flights'), 'letsfg/flights')
  assert.equal(paths.get('io.github.letsfg.flights2'), 'letsfg/flights-2')
  assert.equal(paths.get('a.café'), 'ann/cafe-bar')
  const more = pluginPaths([
    {
      id: 'b.drive',
      name: 'Proton Drive for Omarchy',
      repo: 'https://github.com/bo/drive',
    },
    {
      id: 'b.spotify',
      name: 'Omarchy Spotify',
      repo: 'https://github.com/bo/spotify',
    },
    {
      id: 'b.sync',
      name: 'Syncthing Plugin',
      repo: 'https://github.com/bo/sync',
    },
    {
      id: 'b.manager',
      name: 'Plugin Manager',
      repo: 'https://github.com/bo/pm',
    },
  ])
  assert.equal(more.get('b.drive'), 'bo/proton-drive')
  assert.equal(more.get('b.spotify'), 'bo/spotify')
  assert.equal(more.get('b.sync'), 'bo/syncthing')
  assert.equal(more.get('b.manager'), 'bo/plugin-manager')
  assert.equal(
    pluginHref({ path: 'letsfg/flights' }),
    '/plugins/letsfg/flights/',
  )
  assert.equal(thumbUrl(plugin('x')), null)
})

test('a byline names its maker without the rest of the credit', () => {
  const by = (author: string) =>
    makerName({ author, repo: 'https://github.com/ekollof/omaconnect' })
  assert.equal(by('Emiel Kollof <emiel@kollof.nl>'), 'Emiel Kollof')
  assert.equal(by('Emiel Kollof (ekollof)'), 'Emiel Kollof')
  assert.equal(by('Emiel Kollof; based on Omarchy'), 'Emiel Kollof')
  assert.equal(by('Emiel Kollof, based on OmaFace'), 'Emiel Kollof')
  assert.equal(by('Emiel Kollof based on OmaFace'), 'Emiel Kollof')
  assert.equal(by('Emiel Kollof and contributors'), 'Emiel Kollof')
  assert.equal(by('Emiel Kollof and Omaconnect contributors'), 'Emiel Kollof')
  // What leaves no name falls back to the login.
  assert.equal(by('emiel@kollof.nl'), 'ekollof')
  assert.equal(by('@ekollof'), 'ekollof')
  assert.equal(by('m'), 'ekollof')
  assert.equal(
    by('Emiel Kollof of the Omaconnect Plugin Working Group'),
    'ekollof',
  )
  assert.equal(by('marcho78, kristofferR, ekollof'), 'ekollof')
  assert.equal(makerName({ author: 'emiel@kollof.nl' }), null)
  assert.equal(
    makerName({ repo: 'https://github.com/ekollof/omaconnect' }),
    null,
  )
})

test('a maker is credited by login, and found by name too', () => {
  const [entry] = decodeList(
    encodeList(
      [
        plugin('ann.bar', {
          author: 'Ann Example',
          repo: 'https://github.com/AnnX/bar',
        }),
      ],
      null,
    ),
  )
  assert.equal(entry.author, 'AnnX')
  assert.equal(entry.credit, 'Ann Example')
  for (const q of ['annx', 'ann example'])
    assert.equal(queryPlugins([entry], { ...EMPTY_QUERY, q }).items.length, 1)
})
