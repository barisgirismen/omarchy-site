/**
 * The favicon: the square mark in the theme's five shades, crest to dim,
 * banded down it as the mark in the header is.
 *
 * A browser draws the icon on its own tab bar, not on the page, so the
 * shade nearest the bar's colour sinks into it: a pale crest on a light
 * tab, a deep foot on a dark one. The icon carries a version for each,
 * picked by the browser's colour scheme, as the national favicons did.
 * Where a shade falls under the floor against a tab, the whole ramp is
 * drawn in toward its other end in OKLCH lightness, hue and order kept,
 * until that shade stands clear; the bands still step the same way.
 *
 * Pure, so the page, the head script and the build share it.
 */

/** Browser tabs a favicon sits on: Chrome's light one and dark one. */
export const TAB_GROUNDS = { light: '#ffffff', dark: '#202124' } as const
/** How far the band nearest a tab's colour stands off it. */
export const TAB_CONTRAST = 2

const toLinear = (c: number) =>
  c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
const toGamma = (c: number) =>
  c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055

function linearRgb(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) =>
    toLinear(v / 255),
  )
}

/** WCAG contrast between two #rrggbb colours. */
export function contrast(a: string, b: string) {
  const luminance = (hex: string) => {
    const [r, g, b] = linearRgb(hex)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

function toOklab(hex: string): [number, number, number] {
  const [r, g, b] = linearRgb(hex)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function oklabToLinear(L: number, A: number, B: number) {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

/** An OKLab colour as hex, giving up chroma until it fits in sRGB. */
function fromOklab(L: number, A: number, B: number) {
  let rgb = oklabToLinear(L, A, B)
  for (let i = 0; i < 40 && rgb.some((v) => v < -1e-4 || v > 1 + 1e-4); i++) {
    A *= 0.92
    B *= 0.92
    rgb = oklabToLinear(L, A, B)
  }
  return (
    '#' +
    rgb
      .map((v) =>
        Math.round(toGamma(Math.min(1, Math.max(0, v))) * 255)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}

/** The bands as a tab shows them: unchanged where every band stands
 *  clear of it, else drawn in toward the end furthest from it. */
export function forTab(bands: string[], tab: string) {
  const lab = bands.map(toOklab)
  const ground = toOklab(tab)[0]
  const away = (i: number) => Math.abs(lab[i][0] - ground)
  const indices = bands.map((_, i) => i)
  const near = indices.reduce((a, i) => (away(i) < away(a) ? i : a))
  const far = indices.reduce((a, i) => (away(i) > away(a) ? i : a))
  if (contrast(bands[near], tab) >= TAB_CONTRAST) return [...bands]
  const anchor = lab[far][0]
  let toned = [...bands]
  for (let step = 99; step >= 0; step--) {
    const k = step / 100
    toned = lab.map(([L, A, B]) => fromOklab(anchor + (L - anchor) * k, A, B))
    if (contrast(toned[near], tab) >= TAB_CONTRAST) break
  }
  return toned
}

/** The favicon's markup: the light tab's bands, with the dark tab's laid
 *  over them for a browser in dark mode. `stops` are each band's edges in
 *  percent of the mark's height, `path` the mark itself. */
export function faviconSvg(
  bands: string[],
  path: string,
  stops: readonly (readonly [from: number, to: number])[],
) {
  const light = forTab(bands, TAB_GROUNDS.light)
  const dark = forTab(bands, TAB_GROUNDS.dark)
  const gradient = stops
    .flatMap(([from, to], i) =>
      [from, to].map(
        (offset) =>
          `<stop class="b${i}" offset="${offset}%" stop-color="${light[i]}"/>`,
      ),
    )
    .join('')
  const darkTab = dark.some((color, i) => color !== light[i])
    ? `<style>@media (prefers-color-scheme:dark){${dark
        .map((color, i) => `.b${i}{stop-color:${color}}`)
        .join('')}}</style>`
    : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1200">${darkTab}<defs><linearGradient id="b" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="1200">${gradient}</linearGradient></defs><path fill="url(#b)" fill-rule="evenodd" clip-rule="evenodd" d="${path}"/></svg>`
}

export const faviconHref = (svg: string) =>
  `data:image/svg+xml,${encodeURIComponent(svg)}`

/** A theme's `--t-tab-tones` (scripts/lib/national-palette.mjs): each
 *  favicon colour a tab would swallow, and its tone on a light tab and a
 *  dark one. */
export function readTabTones(value: string) {
  const tones = new Map<string, { light: string; dark: string }>()
  for (const entry of value.split(',')) {
    const [hex, light, dark] = entry.trim().split(/\s+/)
    if (!hex || !light || !dark) continue
    // The build shortens a stylesheet's #ffffff to #fff; the blocks, in
    // their image, keep all six digits.
    const key = hex.toLowerCase().replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3')
    tones.set(key, { light, dark })
  }
  return tones
}

/** The SVG inside a `url("data:image/svg+xml,…")` token, if it is one. */
export function imageOf(value: string) {
  const svg = /^url\("data:image\/svg\+xml,(.*)"\)$/.exec(value.trim())?.[1]
  return svg ? decodeURIComponent(svg) : null
}

/**
 * A national theme's favicon: its own blocks (`--t-favicon`, else the
 * flag on the mark, `--t-mark`) clipped to the mark, each colour a tab
 * would swallow toned for a light tab, with the dark tab's laid over it
 * for a browser in dark mode.
 */
export function blocksFaviconSvg(
  blocks: string,
  tabTones: string,
  path: string,
) {
  const tones = readTabTones(tabTones)
  const dark: string[] = []
  const image = blocks
    .replace('<svg ', '<svg width="1200" height="1200" ')
    .replace(/fill='(#[0-9a-f]{6})'/gi, (_, hex: string) => {
      const tabs = tones.get(hex.toLowerCase())
      if (!tabs) return `fill='${hex}'`
      dark.push(`.c${dark.length}{fill:${tabs.dark}}`)
      return `class="c${dark.length - 1}" fill='${tabs.light}'`
    })
  const darkTab = dark.length
    ? `<style>@media (prefers-color-scheme:dark){${dark.join('')}}</style>`
    : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1200">${darkTab}<clipPath id="m"><path fill-rule="evenodd" clip-rule="evenodd" d="${path}"/></clipPath><g clip-path="url(#m)">${image}</g></svg>`
}
