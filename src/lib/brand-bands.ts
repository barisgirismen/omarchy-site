/**
 * The brand's gradient, top to bottom, as bands of the field's inks. The
 * counts are the wordmark's 19 pixel rows. The navbar mark, the word and
 * the hero's logo stamp all lay their colours out by these bands, so the
 * three cannot drift apart.
 */
export type BandInk = 'crest' | 'hover' | 'lit' | 'mid' | 'dim'

export const BRAND_BAND_LAYOUT: readonly (readonly [
  ink: BandInk,
  rows: number,
])[] = [
  ['crest', 5],
  ['hover', 2],
  ['lit', 4],
  ['mid', 3],
  ['dim', 5],
]

export const BRAND_BAND_ROWS = BRAND_BAND_LAYOUT.reduce(
  (sum, [, rows]) => sum + rows,
  0,
)

/** The band at a point down the height, 0 at the top and 1 at the foot. */
export function bandAt(fraction: number): BandInk {
  let edge = 0
  for (const [ink, rows] of BRAND_BAND_LAYOUT) {
    edge += rows / BRAND_BAND_ROWS
    if (fraction < edge) return ink
  }
  return BRAND_BAND_LAYOUT[BRAND_BAND_LAYOUT.length - 1][0]
}

/** The band each of a glyph's rows wears, read at the row's centre: where
 *  the navbar mark's gradient falls on a stroke drawn along that row. */
export function bandsForRows(rows: number): BandInk[] {
  return Array.from({ length: rows }, (_, row) => bandAt((row + 0.5) / rows))
}
