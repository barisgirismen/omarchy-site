import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mediaSizes, withMediaAttributes } from './news-media.ts'

const sizes = new Map([
  ['/news/a.webp', { width: 2000, height: 1125 }],
  ['/news/b.webp', { width: 760, height: 1167 }],
  ['/news/c.mp4', { width: 1440, height: 900 }],
])

test('every picture gets its size, and all but the first load lazily', () => {
  assert.equal(
    withMediaAttributes(
      '<p><img src="/news/a.webp" alt="A" /></p><p><img src="/news/a.webp" alt="B" /></p>',
      sizes,
    ),
    '<p><img src="/news/a.webp" alt="A" width="2000" height="1125" /></p><p><img src="/news/a.webp" alt="B" width="2000" height="1125" loading="lazy" /></p>',
  )
})

test('a width the post sets keeps the picture in proportion', () => {
  assert.equal(
    withMediaAttributes(
      '<img src="/news/a.webp" /><img src="/news/b.webp" alt="Panel" width="380" />',
      sizes,
    ),
    '<img src="/news/a.webp" width="2000" height="1125" /><img src="/news/b.webp" alt="Panel" width="380" height="584" loading="lazy" />',
  )
})

test('a video no longer autoplays or loads up front, and can be paused', () => {
  const html = withMediaAttributes(
    '<video src="/news/c.mp4" autoplay="" muted="" loop="" playsinline="" aria-label="Demo">\n</video>',
    sizes,
  )
  assert.equal(
    html,
    '<video src="/news/c.mp4" muted="" loop="" playsinline="" aria-label="Demo" width="1440" height="900" style="aspect-ratio: 1440 / 900" preload="none" controls controlslist="nodownload noplaybackrate noremoteplayback" disablepictureinpicture data-autoplay>\n</video>',
  )
  assert.doesNotMatch(html, /\sautoplay[\s=]/)
})

test('sizes come from the files the post links to', async () => {
  const found = await mediaSizes(
    '<img src="/news/2026/09/the-omarchy-core-team/core-team.webp" /><video src="/news/2026/12/omarchy-4-6/omarchy-4-6-fingerprint.mp4"></video><img src="https://example.com/x.png" />',
  )
  assert.deepEqual(Object.fromEntries(found), {
    '/news/2026/09/the-omarchy-core-team/core-team.webp': {
      width: 1650,
      height: 240,
    },
    '/news/2026/12/omarchy-4-6/omarchy-4-6-fingerprint.mp4': {
      width: 1440,
      height: 900,
    },
  })
})
