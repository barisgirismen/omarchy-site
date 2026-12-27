import assert from 'node:assert/strict'
import { test } from 'node:test'
import { localeHref } from '../i18n/site.ts'
import { searchPages } from './menu.ts'

const links = (query: string) => searchPages(query).map((page) => page.href)

test('search finds direct destinations across sections and skips languages', () => {
  assert.deepEqual(links('  '), [])
  assert.deepEqual(links('ins TALL'), ['/#install'])
  assert.deepEqual(links('manual'), ['/manual/'])
  assert.deepEqual(links('doctrine'), ['/doctrine/'])
  assert.deepEqual(links('about'), ['/foundation/'])
  assert.deepEqual(links('foundation'), ['/foundation/'])
  assert.deepEqual(links('dansk'), [])
  assert.deepEqual(links('github'), ['https://github.com/omacom/omarchy'])
  assert.deepEqual(links('plugins'), ['https://plugins.omarchy.org'])
  assert.deepEqual(links('themes'), ['https://themes.omarchy.org'])
})

test('three-letter codes and subdomains keep their edition links', () => {
  assert.equal(
    localeHref('fil', '/news/', '#top'),
    'https://omarchy.ph/news/#top',
  )
  assert.equal(
    localeHref('zh-CN', '/themes/', '?q=1'),
    'https://zh.omarchy.org/themes/?q=1',
  )
  assert.equal(
    localeHref('zh-CN', '/manual/'),
    'https://zh.omarchy.org/manual/',
  )
})
