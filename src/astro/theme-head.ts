/**
 * What a page's head carries for its default theme, so a first visit is
 * right before any script runs: the favicon, and the colour of the
 * browser's own bar. Server only: it reads the theme stylesheets as text,
 * as the social card build does.
 */
import { MARK_STOPS, OMARCHY_MARK_PATH } from '@/components/Brand'
import {
  blocksFaviconSvg,
  faviconHref,
  faviconSvg,
  imageOf,
} from '@/lib/favicon'

import stockThemes from '../styles.css?raw'

const nationalThemes = import.meta.glob<string>('../national-themes/*.css', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const STYLESHEETS = [stockThemes, ...Object.values(nationalThemes)]

/** A theme's own block of tokens, from its stylesheet. */
function themeBlock(theme: string) {
  const block = STYLESHEETS.map(
    (css) => css.split(`[data-theme='${theme}'] {`)[1]?.split('\n}')[0],
  ).find(Boolean)
  if (!block) throw new Error(`No stylesheet for theme ${theme}`)
  return block
}

/** One of a theme's tokens, `--t-<name>`, as written, if it has it. */
function themeToken(theme: string, name: string) {
  return new RegExp(`--t-${name}:\\s*(.*?);\\n`).exec(themeBlock(theme))?.[1]
}

/** One of a theme's colour tokens, `--t-<name>`, from its stylesheet. */
export function themeColor(theme: string, name: string) {
  const block = themeBlock(theme)
  const color = new RegExp(`--t-${name}:\\s*(#[0-9a-f]{6});`, 'i').exec(
    block,
  )?.[1]
  if (!color) throw new Error(`No --t-${name} for theme ${theme}`)
  return color.toLowerCase()
}

export function themeFaviconHref(theme: string) {
  // A national theme's own blocks, its flag on the mark, else the bands.
  const blocks =
    imageOf(themeToken(theme, 'favicon') ?? '') ??
    imageOf(themeToken(theme, 'mark') ?? '')
  if (blocks)
    return faviconHref(
      blocksFaviconSvg(
        blocks,
        themeToken(theme, 'tab-tones') ?? '',
        OMARCHY_MARK_PATH,
      ),
    )
  return faviconHref(
    faviconSvg(
      ['crest', 'hover', 'lit', 'mid', 'dim'].map((shade) =>
        themeColor(theme, `field-${shade}`),
      ),
      OMARCHY_MARK_PATH,
      MARK_STOPS.map(([, from, to]) => [from, to] as const),
    ),
  )
}
