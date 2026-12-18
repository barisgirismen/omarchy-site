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

test('desktop cells hold at 11 px, 22 at 2x, whatever the width', () => {
  for (let width = 1100; width <= 3840; width++) {
    assert.equal(fitCell(width, 1), 11, `${width}@1`)
    assert.equal(fitCell(width * 2, 2), 22, `${width}@2`)
  }
})

test('a common screen size is whole cells edge to edge', () => {
  for (const [w, h, dpr] of [
    [1920, 1080, 1],
    [2560, 1440, 1],
    [1440, 900, 1],
    [1920, 1080, 2],
    [1920, 1080, 1.25],
  ]) {
    const W = Math.round(w * dpr)
    const H = Math.round(h * dpr)
    const cell = fitCell(W, dpr, H)
    assert.equal(W % cell, 0, `${w}x${h}@${dpr} across`)
    assert.equal(H % cell, 0, `${w}x${h}@${dpr} down`)
    assert.ok(Math.abs(cell - fitCell(W, dpr)) <= fitCell(W, dpr) / 10)
  }
  // Any other window keeps the usual size.
  assert.equal(fitCell(1919, 1, 1080), 11)
})

test('the cell never shrinks as the window widens', () => {
  for (const dpr of [1, 1.25, 1.5, 2, 3]) {
    let last = 0
    for (let css = 320; css <= 3840; css++) {
      const cell = fitCell(Math.round(css * dpr), dpr)
      assert.ok(cell >= last, `${css}@${dpr}`)
      last = cell
    }
  }
})
