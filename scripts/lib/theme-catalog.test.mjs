import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  hueOf,
  listedTheme,
  modeOf,
  parseColorsToml,
  stockName,
  stockTheme,
} from './theme-catalog.mjs'

const catalogEntry = {
  slug: 'neon',
  name: 'Neon — Night',
  repo: 'https://github.com/someone/omarchy-neon-theme',
  author: { login: 'someone', url: 'https://github.com/someone' },
  description: 'Bright — and loud',
  license: 'MIT',
  mode: 'dark',
  hue: 'pink',
  colors: {
    accent: '#FF00AA',
    background: '#111',
    foreground: '#eeeeeeff',
    red: '#f00',
    yellow: '#ff0',
    green: '#0f0',
    cyan: '#0ff',
    blue: '#00f',
    magenta: '#f0f',
    selection: '#333333',
  },
  installed_files: [
    'colors.toml',
    'backgrounds/10-b.png',
    'backgrounds/2-a.jpg',
    'backgrounds/loop.mp4',
    'backgrounds/intros/2-a.mp4',
  ],
  backgrounds: { count: 3, has_video: true, total_bytes: 1234 },
  preview: { placeholder: '#121212' },
  commit: 'abc123',
  pushed_at: '2026-12-12T16:11:49Z',
  stars: 5,
  added_at: '2026-12-01',
  tags: ['neon'],
  featured: true,
}

test('a listed theme keeps what the directory and its page show', () => {
  const { card, details } = listedTheme(catalogEntry)
  assert.equal(card.name, 'Neon - Night')
  assert.equal(card.description, 'Bright - and loud')
  assert.equal(card.featured, true)
  assert.equal(card.video, true)
  assert.equal(card.ground, '#121212')
  assert.deepEqual(card.strip.slice(0, 3), ['#ff00aa', '#111111', '#eeeeee'])
  assert.equal(details.colors.selection, undefined)
  assert.deepEqual(details.wallpapers, {
    base: 'https://raw.githubusercontent.com/someone/omarchy-neon-theme/abc123/backgrounds/',
    images: ['2-a.jpg', '10-b.png'],
    videos: ['loop.mp4'],
    bytes: 1234,
  })
})

test('bad registry data never becomes a link or install command', () => {
  for (const change of [
    { repo: 'https://github.com/someone/theme; echo extra' },
    { author: { login: 'not/a/login' } },
    { tags: [null] },
  ])
    assert.throws(
      () => listedTheme({ ...catalogEntry, ...change }),
      /Invalid theme/,
    )
  assert.throws(
    () => stockTheme({ id: 'test', toml: '<html>Missing</html>' }),
    /Invalid colors/,
  )
})

test('a stock theme is read from its colors.toml', () => {
  const toml = 'mode = "light"\naccent = "#1e66f5"\nbackground = "#eff1f5"\n'
  const { card, details } = stockTheme({
    id: 'catppuccin-latte',
    name: 'Catppuccin Latte',
    toml,
    version: '4.6.1',
    preview: null,
  })
  assert.equal(card.mode, 'light')
  assert.equal(card.hue, 'blue')
  assert.equal(card.stock, true)
  assert.match(
    card.preview,
    /v4\.6\.1\/themes\/catppuccin-latte\/preview\.png$/,
  )
  assert.match(details.repo, /tree\/v4\.6\.1\/themes\/catppuccin-latte$/)
})

test('colors decide a mode and a hue the way the registry does', () => {
  assert.equal(modeOf('#1a1b26'), 'dark')
  assert.equal(modeOf('#ffffff'), 'light')
  assert.equal(hueOf('#7aa2f7'), 'blue')
  assert.equal(hueOf('#9ece6a'), 'green')
  assert.equal(hueOf('#808080'), 'gray')
  assert.deepEqual(parseColorsToml('# x\nred = "#f00"\nmode="dark"'), {
    red: '#f00',
    mode: 'dark',
  })
})

test('a stock theme is named as the picker names it, else from its id', () => {
  assert.equal(
    stockName('rose-pine', [{ id: 'rose-pine', name: 'Rosé Pine' }]),
    'Rosé Pine',
  )
  assert.equal(stockName('jade-horse'), 'Jade Horse')
})
