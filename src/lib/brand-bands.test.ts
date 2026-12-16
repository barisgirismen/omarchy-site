import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BRAND_BAND_LAYOUT, bandAt, bandsForRows } from './brand-bands.ts'
import { mixOklab, oklabToRgb, rgbToOklab } from './oklab.ts'

const runs = (bands: string[]) =>
  bands.reduce<[string, number][]>((out, band) => {
    const last = out[out.length - 1]
    if (last?.[0] === band) last[1]++
    else out.push([band, 1])
    return out
  }, [])

test('the word takes the layout row for row', () => {
  assert.deepEqual(runs(bandsForRows(19)), BRAND_BAND_LAYOUT)
})

test('the 15-row logo wears the bands in order, as the mark does', () => {
  assert.deepEqual(runs(bandsForRows(15)), [
    ['crest', 4],
    ['hover', 2],
    ['lit', 3],
    ['mid', 2],
    ['dim', 4],
  ])
  // The mark's strokes run along rows 0, 2, 7, 12 and 14 of its 1200 box,
  // centred at y 40, 200, 600, 1000 and 1160 of its gradient.
  for (const row of [0, 2, 7, 12, 14])
    assert.equal(bandsForRows(15)[row], bandAt((row * 80 + 40) / 1200))
})

test('bandAt holds the ends', () => {
  assert.equal(bandAt(0), 'crest')
  assert.equal(bandAt(0.999), 'dim')
  assert.equal(bandAt(1), 'dim')
})

test('OKLab round-trips sRGB bytes', () => {
  for (const rgb of [
    [0, 0, 0],
    [255, 255, 255],
    [158, 206, 106],
    [30, 102, 245],
  ] as const)
    assert.deepEqual(oklabToRgb(rgbToOklab(rgb)), [...rgb])
})

test('mixOklab keeps its ends and lands midway in lightness', () => {
  const a = [218, 236, 198] as const
  const b = [57, 72, 46] as const
  assert.deepEqual(mixOklab(a, b, 0), [...a])
  assert.deepEqual(mixOklab(a, b, 1), [...b])
  const mid = rgbToOklab(mixOklab(a, b, 0.5))[0]
  const want = (rgbToOklab(a)[0] + rgbToOklab(b)[0]) / 2
  assert.ok(Math.abs(mid - want) < 0.005)
})
