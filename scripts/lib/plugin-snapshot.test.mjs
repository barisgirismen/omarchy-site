import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  serializeSnapshot,
  serializeStats,
  snapshotPlugin,
  snapshotPlugins,
} from './plugin-snapshot.mjs'
import { createRedirects } from '../site-passthrough.mjs'

const commit = 'a'.repeat(40)
const later = 'b'.repeat(40)

test('a malformed catalog cannot replace the saved plugins', () => {
  const p = { id: 'ann.bar', name: 'Bar', repo: 'https://github.com/ann/bar' }
  for (const plugins of [
    [p, p],
    [{ ...p, category: {} }],
    [{ ...p, installAvailable: true, installCommand: 'echo unexpected' }],
  ]) {
    assert.throws(() => snapshotPlugins({ plugins }), /Invalid plugin/)
  }
})

test('a listed plugin keeps what its page needs, decided once', () => {
  const p = snapshotPlugin({
    id: 'io.github.ann.bar',
    name: 'Bar — fancy',
    description: 'Shows things',
    author: 'Ann',
    category: 'Widgets',
    tags: ['bar'],
    stars: 3,
    sourceType: 'community',
    verificationStatus: 'verified',
    verificationSnapshotStatus: 'verified',
    verificationCommit: commit,
    verificationCoverage: 'update-unverified',
    repositoryLayout: 'root-plugin',
    installAvailable: true,
    installCommand:
      'omarchy plugin add https://github.com/ann/bar.git --enable',
    installNote: 'Omarchy clones the current upstream repository…',
    status: 'Available',
    repo: 'https://github.com/ann/bar',
    listingValidatedCommit: commit,
    listingValidatedAt: '2026-08-01T10:00:00Z',
    upstreamObservedCommit: later,
    upstreamCheckedAt: '2026-12-17T10:00:00Z',
    upstreamCheckStatus: 'passed',
    previewThumbnail: 'assets/img/plugins/1-ann-bar-card.webp',
    previewImage: 'assets/img/plugins/1-ann-bar-detail.webp',
    license: 'See repository',
  })
  assert.deepEqual(p, {
    id: 'io.github.ann.bar',
    name: 'Bar - fancy',
    description: 'Shows things',
    author: 'Ann',
    category: 'Widgets',
    tags: ['bar'],
    stars: 3,
    verified: true,
    snapshotVerified: true,
    updateUnverified: true,
    status: 'Available',
    command: 'omarchy plugin add https://github.com/ann/bar.git --enable',
    repo: 'https://github.com/ann/bar',
    listingCommit: commit,
    listingAt: '2026-08-01',
    upstreamCommit: later,
    preview: '1-ann-bar',
  })
})

test('a failed check offers no command, and a built-in its own', () => {
  const failed = snapshotPlugin({
    id: 'x.y',
    name: 'Y',
    installAvailable: true,
    installCommand: 'omarchy plugin add …',
    upstreamCheckStatus: 'failed',
    repositoryLayout: 'root-plugin',
  })
  assert.equal(failed.command, undefined)
  assert.equal(failed.status, 'Compatibility failed')
  const builtIn = snapshotPlugin({
    id: 'omarchy.clock',
    name: 'Clock',
    sourceType: 'builtin',
    builtIn: true,
    officialCommand: 'omarchy plugin enable omarchy.clock',
    officialCommandLabel: 'Enable plugin',
    repo: 'javascript:alert(1)',
  })
  assert.equal(builtIn.command, 'omarchy plugin enable omarchy.clock')
  assert.equal(builtIn.commandLabel, 'Enable plugin')
  assert.equal(builtIn.repo, undefined)
})

test("an author's email address isn't kept", () => {
  const author = (text) =>
    snapshotPlugin({ id: 'x.y', name: 'Y', author: text }).author
  assert.equal(author('Ann Lee <ann@mail.example>'), 'Ann Lee')
  assert.equal(author('Ann ann@mail.example, Bo'), 'Ann, Bo')
  assert.equal(author('ann@mail.example'), undefined)
  assert.equal(author('Ann (@ann)'), 'Ann (@ann)')
})

test('the snapshot has one plugin to a line', () => {
  const text = serializeSnapshot('now', [{ id: 'a' }, { id: 'b' }])
  assert.equal(text.split('\n').length, 5)
  assert.deepEqual(JSON.parse(text), {
    generatedAt: 'now',
    plugins: [{ id: 'a' }, { id: 'b' }],
  })
})

test('old plugin addresses land on the pages that replaced them', () => {
  const redirects = createRedirects([
    { id: 'omarchy.clock', name: 'Clock', builtIn: true },
    {
      id: 'io.github.ann.bar',
      name: 'The Bar',
      repo: 'https://github.com/Ann/omarchy-bar',
    },
    { id: 'dock', name: 'Dock', repo: 'https://github.com/bo/dock' },
    { id: 'publish', name: 'Publish', repo: 'https://github.com/bo/publish' },
  ])
  assert.equal(
    redirects['/plugins/io.github.ann.bar/'],
    '/plugins/ann/the-bar/',
  )
  assert.equal(redirects['/plugins/omarchy.clock/'], '/plugins/omarchy/clock/')
  assert.equal(redirects['/plugins/dock/'], '/plugins/bo/dock/')
  assert.equal(redirects['/plugins/'], undefined)
  assert.equal(redirects['/plugins/publish/'], undefined)
  assert.equal(redirects['/plugins/develop/'], '/plugins/publish/')
})

test('the counts keep listed plugins only, as [views, copies, hearts]', () => {
  const text = serializeStats([{ id: 'a' }, { id: 'b' }, { id: 'c' }], {
    a: { views: 10, copies: 2, hearts: 1 },
    b: { views: 0, copies: 0, hearts: 0 },
    gone: { views: 5, copies: 1, hearts: 0 },
    c: { views: -1, copies: 'x', hearts: 3 },
  })
  assert.deepEqual(JSON.parse(text), { a: [10, 2, 1], c: [0, 0, 3] })
})
