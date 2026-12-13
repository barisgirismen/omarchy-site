/**
 * The favicon a page's own link carries: its default theme's, so a first
 * visit shows the right bands before any script runs. Server only: it reads
 * the theme stylesheets as text, as the social card build does.
 */
import { MARK_STOPS, OMARCHY_MARK_PATH } from '@/components/Brand'
import { faviconHref, faviconSvg } from '@/lib/favicon'

import stockThemes from '../styles.css?raw'

const nationalThemes = import.meta.glob<string>('../national-themes/*.css', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const STYLESHEETS = [stockThemes, ...Object.values(nationalThemes)]

/** A theme's five field shades, crest to dim, from its stylesheet. */
function fieldShades(theme: string) {
  const block = STYLESHEETS.map(
    (css) => css.split(`[data-theme='${theme}'] {`)[1]?.split('}')[0],
  ).find(Boolean)
  if (!block) throw new Error(`No stylesheet for theme ${theme}`)
  return ['crest', 'hover', 'lit', 'mid', 'dim'].map((shade) => {
    const color = new RegExp(
      `--t-field-${shade}:\\s*(#[0-9a-f]{6});`,
      'i',
    ).exec(block)?.[1]
    if (!color) throw new Error(`No --t-field-${shade} for theme ${theme}`)
    return color.toLowerCase()
  })
}

export function themeFaviconHref(theme: string) {
  return faviconHref(
    faviconSvg(
      fieldShades(theme),
      OMARCHY_MARK_PATH,
      MARK_STOPS.map(([, from, to]) => [from, to] as const),
    ),
  )
}
