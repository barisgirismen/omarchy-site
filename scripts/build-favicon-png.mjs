/**
 * Renders assets/images/favicon.png, the icon for browsers that skip SVG
 * favicons (Safari): the default theme's banded mark, toned for a light tab,
 * the default there. Run after changing Tokyo Night's field shades or the
 * favicon (src/lib/favicon.ts): npm run build:favicon
 */
import sharp from 'sharp'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { faviconSvg } from '../src/lib/favicon.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8')
const brand = fs.readFileSync(
  path.join(root, 'src/components/Brand.tsx'),
  'utf8',
)

const block = css.split(`[data-theme='tokyo-night'] {`)[1].split('}')[0]
const bands = ['crest', 'hover', 'lit', 'mid', 'dim'].map(
  (shade) =>
    new RegExp(`--t-field-${shade}:\\s*(#[0-9a-f]{6});`, 'i').exec(block)[1],
)
const markPath = /OMARCHY_MARK_PATH =\s*'([^']+)'/.exec(brand)[1]
// The square mark's band split (MARK_BANDS in Brand.tsx), in its blocks.
const split = [
  ...(
    /const MARK_BANDS: Bands = \[([\s\S]*?)\n\]/.exec(brand)?.[1] ?? ''
  ).matchAll(/, (\d+)\]/g),
].map(([, rows]) => Number(rows))
if (split.length !== 5) throw new Error('Could not read MARK_BANDS')
const total = split.reduce((a, b) => a + b, 0)
const stops = split.map((rows, i) => {
  const from = split.slice(0, i).reduce((a, b) => a + b, 0)
  return [(from / total) * 100, ((from + rows) / total) * 100]
})

// The light tab's version only: no dark-mode rule for a still image.
const svg = faviconSvg(bands, markPath, stops).replace(
  /<style>.*?<\/style>/,
  '',
)
const out = path.join(root, 'assets/images/favicon.png')
await sharp(Buffer.from(svg), { density: 72 * (300 / 1200) * 4 })
  .resize(300, 300)
  .png()
  .toFile(out)
console.log(`favicon.png: Tokyo Night, light tab, split ${split.join('·')}`)
