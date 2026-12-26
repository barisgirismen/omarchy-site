import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  themePaths,
  DEFAULT_QUERY,
  collectionCounts,
  directoryHref,
  installCommand,
  newThemes,
  parseQuery,
  queryString,
  refineCounts,
  selectThemes,
  unlikeness,
  wallpaperUrls,
} from './theme-directory.ts'
import type { Directory, ThemeCard, ThemeDetails } from './theme-directory.ts'

const theme = (slug: string, over: Partial<ThemeCard> = {}): ThemeCard => ({
  slug,
  name: slug.replace(/^./, (c) => c.toUpperCase()),
  author: 'someone',
  mode: 'dark',
  hue: 'blue',
  tags: [],
  stars: 0,
  added: '2026-11-01',
  description: '',
  commit: 'abc',
  ground: '#000000',
  strip: ['#7aa2f7', '#1a1b26', '#c0caf5'],
  ...over,
})

const themes = [
  theme('tokyo-night', { stock: true, author: 'omacom', added: null }),
  theme('latte', {
    mode: 'light',
    hue: 'orange',
    stars: 12,
    tags: ['warm', 'pastel'],
    added: '2026-12-15',
  }),
  theme('neon', {
    hue: 'pink',
    stars: 40,
    tags: ['neon'],
    video: true,
    author: 'Artist',
    description: 'A city at night',
    featured: true,
    added: '2026-12-01',
  }),
  theme('ember', { hue: 'red', stars: 3, tags: ['warm'], added: '2026-12-10' }),
]
const dir: Directory = {
  themes,
  fresh: newThemes(themes, '2026-12-17T06:00:00Z'),
}

test('a query survives the trip through the address, defaults left out', () => {
  const query = {
    ...DEFAULT_QUERY,
    q: 'city',
    collection: 'featured' as const,
    hue: ['teal' as const, 'blue' as const],
    tag: ['warm'],
    video: true,
    author: 'Artist',
    sort: 'name' as const,
  }
  const text = queryString(query)
  assert.equal(
    text,
    '?q=city&collection=featured&hue=teal,blue&tag=warm&video=1&author=Artist&sort=name',
  )
  assert.deepEqual(parseQuery(text), { ...query, hue: ['teal', 'blue'] })
  assert.equal(queryString(DEFAULT_QUERY), '')
  assert.equal(directoryHref({ author: 'x' }), '/themes/?author=x')
})

test('an address it cannot use falls back to the defaults', () => {
  assert.deepEqual(
    parseQuery('?collection=nope&mode=grey&hue=mauve&sort=random'),
    DEFAULT_QUERY,
  )
})

test('popular puts the most stars first and the stock themes last', () => {
  const names = selectThemes(dir, DEFAULT_QUERY).map((t) => t.slug)
  assert.deepEqual(names, ['neon', 'latte', 'ember', 'tokyo-night'])
})

test('search reads the name, author, tags and description', () => {
  const find = (q: string) =>
    selectThemes(dir, { ...DEFAULT_QUERY, q }).map((t) => t.slug)
  assert.deepEqual(find('city night'), ['neon'])
  assert.deepEqual(find('artist'), ['neon'])
  assert.deepEqual(find('pastel'), ['latte'])
  assert.deepEqual(find('tokyo'), ['tokyo-night'])
})

test('hues and tags match any picked; the rest narrow together', () => {
  const pick = (change: object) =>
    selectThemes(dir, { ...DEFAULT_QUERY, ...change }).map((t) => t.slug)
  assert.deepEqual(pick({ hue: ['red', 'orange'] }), ['latte', 'ember'])
  assert.deepEqual(pick({ tag: ['warm', 'neon'] }), ['neon', 'latte', 'ember'])
  assert.deepEqual(pick({ tag: ['warm'], mode: 'light' }), ['latte'])
  assert.deepEqual(pick({ video: true }), ['neon'])
  assert.deepEqual(pick({ author: 'artist' }), ['neon'])
})

test('each count is what picking that option would leave', () => {
  const counts = refineCounts(dir, { ...DEFAULT_QUERY, hue: ['red'] })
  assert.equal(counts.hue.orange, 1)
  assert.equal(counts.mode.dark, 1)
  assert.equal(counts.mode.light, undefined)
  assert.equal(counts.video, 0)
})

test('collections: featured, stock, and new this month without bulk imports', () => {
  assert.deepEqual(collectionCounts(dir), {
    all: 4,
    featured: 1,
    stock: 1,
    new: 3,
  })
  const imported = Array.from({ length: 101 }, (_, i) =>
    theme(`old-${i}`, { added: '2026-12-10' }),
  )
  assert.equal(newThemes(imported, '2026-12-17T00:00:00Z').size, 0)
  // A busy day of the registry's own is still new.
  assert.equal(
    newThemes(imported.slice(0, 47), '2026-12-17T00:00:00Z').size,
    47,
  )
})

test('a listed theme installs from its repository; a stock one is set', () => {
  const details: ThemeDetails = {
    repo: 'https://github.com/a/omarchy-b-theme',
    license: null,
    colors: {},
    wallpapers: {
      base: 'https://raw.githubusercontent.com/a/b/abc/backgrounds/',
      images: ['1 sea.jpg'],
      videos: ['loop.mp4'],
      bytes: 10,
    },
    updated: null,
  }
  assert.equal(
    installCommand(themes[1], details),
    'omarchy theme install https://github.com/a/omarchy-b-theme',
  )
  assert.equal(
    installCommand(themes[0], details),
    'omarchy theme set tokyo-night',
  )
  assert.deepEqual(
    wallpaperUrls(details).map((w) => [w.url.split('/').pop(), w.video]),
    [
      ['1%20sea.jpg', false],
      ['loop.mp4', true],
    ],
  )
})

test('themes are closer for the same hue and shared tags', () => {
  const a = theme('a', { tags: ['warm'] })
  assert.ok(
    unlikeness(a, theme('b', { tags: ['warm'] })) <
      unlikeness(a, theme('c', { hue: 'red' })),
  )
})

test('shadeOf splits the gray bucket by the background', async () => {
  const { shadeOf } = await import('./theme-directory.ts')
  assert.equal(shadeOf('gray', '#ffffff'), 'white')
  assert.equal(shadeOf('gray', '#f4f5f7'), 'white')
  assert.equal(shadeOf('gray', '#000000'), 'black')
  assert.equal(shadeOf('gray', '#161616'), 'black')
  // A dark gray ground, a navy one and a tan one stay gray.
  assert.equal(shadeOf('gray', '#222222'), 'gray')
  assert.equal(shadeOf('gray', '#0a101f'), 'gray')
  assert.equal(shadeOf('gray', '#ecd3a1'), 'gray')
  // Only the gray bucket is split.
  assert.equal(shadeOf('blue', '#000000'), 'blue')
})

test('a theme lives at its owner and its name', () => {
  const paths = themePaths([
    { slug: 'tokyo-night', author: null, stock: true },
    { slug: 'sunset-drive', author: 'tahayvr' },
    { slug: 'gruvbox-Ann', author: 'Ann' },
    { slug: 'nord-bo', author: 'bo' },
    { slug: 'nord', author: 'bo' },
  ])
  assert.equal(paths.get('tokyo-night'), 'omarchy/tokyo-night')
  assert.equal(paths.get('sunset-drive'), 'tahayvr/sunset-drive')
  assert.equal(paths.get('gruvbox-Ann'), 'ann/gruvbox')
  assert.equal(paths.get('nord-bo'), 'bo/nord-bo')
  assert.equal(paths.get('nord'), 'bo/nord')
})

test('a theme address leaves off the theme and omarchy it repeats', () => {
  const paths = themePaths([
    { slug: 'theme-cosmos', author: 'tcballard' },
    { slug: 'gerenuk-omarchy', author: 'ann' },
    { slug: 'theme', author: 'bo' },
  ])
  assert.equal(paths.get('theme-cosmos'), 'tcballard/cosmos')
  assert.equal(paths.get('gerenuk-omarchy'), 'ann/gerenuk')
  assert.equal(paths.get('theme'), 'bo/theme')
})
