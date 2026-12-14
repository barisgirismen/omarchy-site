import assert from 'node:assert/strict'
import { test } from 'node:test'
import { WORDMARK_ROWS } from '../data/wordmark-bitmap.ts'
import { bitmapMask, fitCell } from './pixel-grid.ts'

const svgOf = (mask: string) =>
  decodeURIComponent(mask.slice('url("data:image/svg+xml,'.length, -2))

test('the bitmap mask draws each run of lit cells as one cell-unit rect', () => {
  const svg = svgOf(bitmapMask(['0110', '1111', '0000']))
  assert.match(svg, /viewBox='0 0 4 3'/)
  assert.match(svg, /preserveAspectRatio='none'/)
  assert.match(svg, /d='M1 0h2v1h-2zM0 1h4v1h-4z'/)
})

test('the wordmark mask covers exactly the bitmap the canvas draws', () => {
  const svg = svgOf(bitmapMask(WORDMARK_ROWS))
  const lit = new Set<string>()
  for (const [, x, y, w] of svg.matchAll(/M(\d+) (\d+)h(\d+)/g))
    for (let i = 0; i < +w; i++) lit.add(`${+x + i},${y}`)
  WORDMARK_ROWS.forEach((row, y) =>
    [...row].forEach((bit, x) =>
      assert.equal(lit.has(`${x},${y}`), bit === '1', `cell ${x},${y}`),
    ),
  )
})

test('the mask URL needs no escaping inside a style attribute', () => {
  assert.doesNotMatch(bitmapMask(WORDMARK_ROWS).slice(5, -2), /[<>#"]/)
})

test('common screen widths fill exactly with whole cells', () => {
  for (const [width, dpr] of [
    [1280, 1],
    [1440, 1],
    [1920, 1],
    [2560, 1],
    [3440, 1],
    [2560, 2],
    [2880, 2],
    [1170, 3],
  ]) {
    assert.ok(width % fitCell(width, dpr) <= dpr, `${width}@${dpr}`)
  }
})

test('the cell shrinks at most 2 px, and only to leave less over', () => {
  for (let width = 320; width <= 3840; width++) {
    const target = Math.round((Math.min((width - 48) * 0.88, 896) * 1) / 81)
    const cell = fitCell(width, 1)
    assert.ok(cell <= target && cell >= target - 2, `${width}`)
    if (cell < target) assert.ok(width % cell < width % target, `${width}`)
  }
})
