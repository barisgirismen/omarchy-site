import { inlineJson } from './inline-json'

import { MARK_STOPS, OMARCHY_MARK_PATH } from '@/components/Brand'
import {
  blocksFaviconSvg,
  faviconHref,
  faviconSvg,
  imageOf,
} from '@/lib/favicon'
import { runThemeViewTransition } from '@/lib/theme-transition'

import { HOME_THEME, REPLACED_THEMES, SITE_THEMES } from './site-themes.ts'
export { SITE_THEMES, type SiteTheme } from './site-themes.ts'

/** A national site opens in its own country's theme, any other in Tokyo Night. */
export const DEFAULT_THEME = HOME_THEME?.id ?? 'tokyo-night'
export const THEME_KEY = 'omarchy-site-theme'
/** Fired on <window> after a theme lands, for canvas renderers to re-read. */
export const THEME_EVENT = 'omarchy-theme'
/** Ask the mounted ThemePicker to open (footer link, menu). */
export const OPEN_PICKER_EVENT = 'omarchy-open-picker'
/** Fired with detail { open } whenever the picker opens or closes. */
export const PICKER_STATE_EVENT = 'omarchy-picker-state'
/** The last favicon painted, with its theme, so the head script can put
 *  it up before the first frame: the theme's colours live in the
 *  stylesheet, which loads after that script runs. */
export const FAVICON_KEY = 'omarchy-site-favicon'
/** The theme's two grounds the browser's bar can open on (the page's and
 *  the hero's), kept with the theme for the head script, as the favicon is. */
export const CHROME_KEY = 'omarchy-site-chrome'

/** Apply the saved palette before paint, or the default for anyone who hasn't picked one,
 * and put up the browser bar's colour and the favicon last kept for it. The page's own
 * tags already carry the default theme's. The favicon is owned outside React so
 * replacing it cannot break reconciliation. */
export const themeInitScript = `(function(){var t=${inlineJson(DEFAULT_THEME)};try{var s=localStorage.getItem(${inlineJson(THEME_KEY)});s=${inlineJson(REPLACED_THEMES)}[s]||s;if(${inlineJson(
  SITE_THEMES.map((t) => t.id),
)}.indexOf(s)>=0)t=s}catch(e){}document.documentElement.dataset.theme=t;try{var c=JSON.parse(localStorage.getItem(${inlineJson(CHROME_KEY)})),m=document.querySelector('meta[name="theme-color"]');if(c&&c[0]===t&&m){var g=c[m.getAttribute('data-ground')==='field-bg'?2:1];if(g)m.setAttribute('content',g)}}catch(e){}var h;try{var f=JSON.parse(localStorage.getItem(${inlineJson(FAVICON_KEY)}));if(f&&f[0]===t)h=f[1]}catch(e){}var o=document.querySelector('link[rel="icon"][data-theme-icon]');if(o&&(!h||o.getAttribute('href')===h))return;var l=document.createElement('link');l.rel='icon';l.type='image/svg+xml';l.href=h||'/brand/omarchy-logo.svg';l.setAttribute('data-theme-icon','');l.setAttribute('data-astro-transition-persist','theme-icon');if(o)o.replaceWith(l);else document.head.appendChild(l)})()`

export function readTheme(): string {
  try {
    const saved = localStorage.getItem(THEME_KEY) ?? ''
    const stored = REPLACED_THEMES[saved] ?? saved
    if (SITE_THEMES.some((t) => t.id === stored)) return stored as string
  } catch {
    /* storage unavailable */
  }
  return DEFAULT_THEME
}

const FIELD_SHADES = ['crest', 'hover', 'lit', 'mid', 'dim']

/** Paint the favicon in the theme's bands, and keep it for the head script. */
export function paintFavicon() {
  const style = getComputedStyle(document.documentElement)
  // A national theme's own blocks, its flag on the mark, else the bands.
  const blocks =
    imageOf(style.getPropertyValue('--t-favicon')) ??
    imageOf(style.getPropertyValue('--t-mark'))
  const bands = FIELD_SHADES.map((shade) =>
    style.getPropertyValue(`--t-field-${shade}`).trim().toLowerCase(),
  )
  if (!blocks && bands.some((color) => !/^#[0-9a-f]{6}$/i.test(color))) return
  const href = faviconHref(
    blocks
      ? blocksFaviconSvg(
          blocks,
          style.getPropertyValue('--t-tab-tones'),
          OMARCHY_MARK_PATH,
        )
      : faviconSvg(
          bands,
          OMARCHY_MARK_PATH,
          MARK_STOPS.map(([, from, to]) => [from, to] as const),
        ),
  )
  try {
    localStorage.setItem(
      FAVICON_KEY,
      JSON.stringify([document.documentElement.dataset.theme, href]),
    )
  } catch {
    /* storage unavailable */
  }
  setFavicon(href)
}

/** Replace the favicon link to invalidate browsers that cache it by element.
 *  It keeps the persist id, so a client-side navigation keeps it too. */
function setFavicon(href: string) {
  const current = document.querySelector('link[rel="icon"][data-theme-icon]')
  if (current?.getAttribute('href') === href) return
  const link = document.createElement('link')
  link.rel = 'icon'
  link.type = 'image/svg+xml'
  link.setAttribute('data-theme-icon', '')
  link.setAttribute('data-astro-transition-persist', 'theme-icon')
  link.href = href
  document
    .querySelectorAll('link[rel="icon"][data-theme-icon]')
    .forEach((old) => old.remove())
  document.head.appendChild(link)
}

/**
 * Resolves any CSS colour - oklch, color-mix, a bare keyword - to bytes, by
 * asking the canvas to paint it. Computed background colours on this site are
 * serialised in whatever space they were authored in, and a meta tag wants
 * one concrete value.
 */
let probe: CanvasRenderingContext2D | null | undefined
function toBytes(color: string) {
  if (probe === undefined) {
    probe =
      document.createElement('canvas').getContext('2d', {
        willReadFrequently: true,
      }) ?? null
  }
  if (!probe) return null
  probe.clearRect(0, 0, 1, 1)
  probe.fillStyle = color
  probe.fillRect(0, 0, 1, 1)
  const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data
  return { r, g, b, a }
}

const hex = (n: number) => n.toString(16).padStart(2, '0')

/**
 * The page's own ground at a point: the section, main or body it sits on,
 * never the content laid over that. A plugin card is lighter than the section
 * it sits in and an image is any colour at all, so asking what is painted at
 * a point answers with whatever happens to be there; asking which of the
 * page's grounds is there answers with the thing that surrounds it.
 *
 * The bar is skipped, or it would sample itself.
 */
function groundAtPoint(x: number, y: number) {
  const GROUNDS = 'section, main, footer, body'
  const hit = document
    .elementsFromPoint(x, y)
    .find((el) => !el.closest('header'))
  let el: Element | null = hit?.closest(GROUNDS) ?? null
  while (el) {
    const rgb = toBytes(getComputedStyle(el).backgroundColor)
    // A ground you can see through is not the ground; keep going up.
    if (rgb && rgb.a >= 250) return { el, rgb }
    el = el.parentElement?.closest(GROUNDS) ?? null
  }
  return null
}

const paint6 = (rgb: { r: number; g: number; b: number }) =>
  `#${hex(rgb.r)}${hex(rgb.g)}${hex(rgb.b)}`

/**
 * The colour a given ground is painted, walking up while it is see-through:
 * a section with no background of its own is showing the page's.
 */
export function groundOf(node: Element) {
  let el: Element | null = node
  while (el) {
    const rgb = toBytes(getComputedStyle(el).backgroundColor)
    if (rgb && rgb.a >= 250) return paint6(rgb)
    el = el.parentElement
  }
  return null
}

/** The colour of the ground at a single point. */
export function groundAt(x: number, y: number) {
  const found = groundAtPoint(x, y)
  return found ? paint6(found.rgb) : null
}

/**
 * The colour a horizontal strip is sitting on, blended where it straddles two
 * grounds in proportion to how much of the strip each one holds.
 *
 * A 56px bar over a section boundary can only be one colour, and choosing one
 * side meant it changed the instant the edge touched it. Mixing by share
 * moves it a pixel at a time instead, so the bar arrives at the next
 * section's colour exactly as that section finishes arriving under it.
 */
export function groundAcross(x: number, top: number, bottom: number) {
  const lower = groundAtPoint(x, bottom)
  if (!lower) return null
  const upper = groundAtPoint(x, top)
  if (!upper || upper.el === lower.el) return paint6(lower.rgb)

  const edges = [
    upper.el.getBoundingClientRect().bottom,
    lower.el.getBoundingClientRect().top,
  ].filter((edge) => edge > top && edge < bottom)
  const boundary = edges.length ? Math.min(...edges) : bottom
  // The share of the strip still held by the ground above.
  const held = (boundary - top) / (bottom - top)
  const blend = (a: number, b: number) => Math.round(a * held + b * (1 - held))
  return paint6({
    r: blend(upper.rgb.r, lower.rgb.r),
    g: blend(upper.rgb.g, lower.rgb.g),
    b: blend(upper.rgb.b, lower.rgb.b),
  })
}

/** The colour at the very top of the window, for the browser's own chrome. */
function topColor() {
  return groundAt(Math.floor(document.documentElement.clientWidth / 2), 1)
}

/** Keep the theme's two grounds for the head script (CHROME_KEY). */
function rememberChrome() {
  const style = getComputedStyle(document.documentElement)
  const grounds = ['bg', 'field-bg'].map((name) =>
    style.getPropertyValue(`--t-${name}`).trim().toLowerCase(),
  )
  if (grounds.some((color) => !/^#(?:[0-9a-f]{3}){1,2}$/.test(color))) return
  try {
    localStorage.setItem(
      CHROME_KEY,
      JSON.stringify([document.documentElement.dataset.theme, ...grounds]),
    )
  } catch {
    /* storage unavailable */
  }
}

export function paintChrome() {
  const root = getComputedStyle(document.documentElement)
  const fallback = root.getPropertyValue('--color-bg').trim()
  const color = topColor() ?? fallback
  if (!color) return
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (!meta) {
    meta = document.createElement('meta')
    meta.name = 'theme-color'
    document.head.appendChild(meta)
  }
  if (meta.content !== color) meta.content = color
}

/**
 * Runs paintChrome as the page moves under that top edge. Returns its own
 * teardown.
 */
export function watchChrome() {
  // Straight from the event, not through a frame. It costs one hit test and a
  // couple of style reads, and iOS defers animation frames during a momentum
  // scroll - which is exactly the part of a scroll this needs to keep up
  // with. scrollend catches the settle on the browsers that fire it.
  rememberChrome()
  paintChrome()
  window.addEventListener('scroll', paintChrome, { passive: true })
  window.addEventListener('scrollend', paintChrome)
  window.addEventListener('resize', paintChrome)
  window.addEventListener('orientationchange', paintChrome)
  return () => {
    window.removeEventListener('scroll', paintChrome)
    window.removeEventListener('scrollend', paintChrome)
    window.removeEventListener('resize', paintChrome)
    window.removeEventListener('orientationchange', paintChrome)
  }
}

/**
 * Applies a theme: stamps it, persists it, and disables transitions for the
 * swap so hundreds of colors don't tween independently. Canvas renderers
 * listen for THEME_EVENT and re-read their colors.
 */
export function applyTheme(id: string) {
  const root = document.documentElement
  root.classList.add('no-transitions')
  root.dataset.theme = id
  try {
    localStorage.setItem(THEME_KEY, id)
  } catch {
    /* storage unavailable */
  }
  paintFavicon()
  paintChrome()
  rememberChrome()
  window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: id }))
  requestAnimationFrame(() => {
    requestAnimationFrame(() => root.classList.remove('no-transitions'))
  })
}

/**
 * Apply a theme through the split-wipe view transition used across the site.
 * Reduced motion and browsers without View Transitions skip the animation.
 */
export function switchTheme(
  id: string,
  after?: () => void,
  options: { frosted?: boolean } = {},
) {
  runThemeViewTransition(
    () => {
      applyTheme(id)
      after?.()
    },
    undefined,
    undefined,
    options.frosted,
  )
}
