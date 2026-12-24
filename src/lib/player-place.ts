import { useSyncExternalStore } from 'react'
import { music } from '@/lib/music'
import { fitMusicCard } from '@/lib/pixel-grid'

/**
 * Where the music player is, so it's never over the page. It's written on the
 * root as data-player, which styles.css lays the player out by:
 *
 *   hero    on the hero's bottom rows, scrolling away with it
 *   foot    the foot of the left column, whose list ends above it
 *   corner  the window's bottom left, where the page has nothing
 *   bar     small, in the navbar: there's no room for it anywhere else
 *
 * data-player-away: the hero's card has scrolled off with the sound turned on
 * at some point, so the bar has it.
 */
export type PlayerPlace = 'hero' | 'foot' | 'corner' | 'bar'

/** The card's height with the space under it, and what it keeps from what's
 *  beside it. px. */
const TALL = 46 + 20
const CLEAR = 20
/** Shorter than this, a left column needs its height for its list. */
const SHORT = 480

const listeners = new Set<() => void>()
let place: PlayerPlace = 'hero'
/** Cards being kept placed: two for a moment where a page brings its own. */
let watched = 0
const root = () => document.documentElement

/** What on the page can be seen, not a wrapper or a section's background. */
const SEEN = 'img, video, svg, button, input, select, iframe, pre, hr'

/** Whether anything on the page, however far down it is, would pass under a
 *  card in the corner: something in the space it takes, unless it's so near
 *  the top that it's always above the card. */
function cornerFree(right: number) {
  const main = document.getElementById('main')
  if (!main) return false
  const above = innerHeight - TALL - CLEAR - scrollY
  for (const el of main.querySelectorAll<HTMLElement>('*')) {
    const text = [...el.childNodes].some(
      (node) => node.nodeType === Node.TEXT_NODE && node.nodeValue?.trim(),
    )
    if (!text && !el.matches(SEEN)) continue
    const box = el.getBoundingClientRect()
    if (box.width < 2 || box.height < 2 || box.bottom <= above) continue
    if (box.left < right && box.right > 0) return false
  }
  return true
}

function choose(card: HTMLElement): PlayerPlace {
  for (const prop of ['width', 'height', 'left', 'top'] as const)
    card.style[prop] = ''
  const cover = card.firstElementChild as HTMLElement | null
  cover?.style.removeProperty('width')
  cover?.style.removeProperty('height')
  if (document.querySelector('[data-hero-sentinel]')) {
    fitMusicCard(card)
    return root().dataset.player as PlayerPlace
  }
  if (!matchMedia('(width >= 64rem)').matches) return 'bar'
  const column = document.querySelector<HTMLElement>('.side-list')
  if (column?.offsetWidth) {
    if (innerHeight < SHORT) return 'bar'
    // As wide as the column's text: a picture's edges, or half a rem in from
    // a row's fill on both sides.
    const row = [...column.querySelectorAll('img, a')].find(
      (el) => el.getBoundingClientRect().width > 0,
    )
    if (!row) return 'bar'
    const box = row.getBoundingClientRect()
    const inset = row.matches('img') ? 0 : 8
    card.style.left = `${box.left + inset}px`
    card.style.width = `${box.width - 2 * inset}px`
    return 'foot'
  }
  root().dataset.player = 'corner'
  return cornerFree(card.getBoundingClientRect().right + CLEAR)
    ? 'corner'
    : 'bar'
}

/** Whether the hero's card is out of sight above the navbar. */
function look() {
  const card = document.querySelector<HTMLElement>('.music-card')
  const bar = document.querySelector('header')
  const away =
    place === 'hero' &&
    music.touched &&
    !!card &&
    !!bar &&
    card.getBoundingClientRect().bottom < bar.getBoundingClientRect().bottom
  root().toggleAttribute('data-player-away', away)
}

export function placePlayer() {
  const card = document.querySelector<HTMLElement>('.music-card')
  if (!card) return
  place = choose(card)
  root().dataset.player = place
  look()
  for (const heard of listeners) heard()
}

/** Keeps it placed: as the window, the page and what's on it change. */
export function watchPlayer() {
  watched++
  let frame = 0
  const soon = () => {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0
        placePlayer()
      })
  }
  let scrolled = 0
  const onScroll = () => {
    if (place === 'hero' && !scrolled)
      scrolled = requestAnimationFrame(() => {
        scrolled = 0
        look()
      })
  }
  // What a page shows can come after it's in (a profile, more results).
  const sizes = new ResizeObserver(soon)
  const page = () => {
    sizes.disconnect()
    const main = document.getElementById('main')
    if (main) sizes.observe(main)
    placePlayer()
  }
  page()
  void document.fonts?.ready.then(soon)
  addEventListener('resize', soon)
  addEventListener('scroll', onScroll, { passive: true })
  document.addEventListener('astro:after-swap', page)
  document.addEventListener('astro:page-load', page)
  return () => {
    cancelAnimationFrame(frame)
    cancelAnimationFrame(scrolled)
    sizes.disconnect()
    removeEventListener('resize', soon)
    removeEventListener('scroll', onScroll)
    document.removeEventListener('astro:after-swap', page)
    document.removeEventListener('astro:page-load', page)
    // The next page's card may be placed already.
    if (--watched) return
    delete root().dataset.player
    root().removeAttribute('data-player-away')
  }
}

/** The place, for what's only worth doing while the player is there. */
export const usePlayerPlace = () =>
  useSyncExternalStore(
    (heard) => {
      listeners.add(heard)
      return () => listeners.delete(heard)
    },
    () => place,
    () => 'hero' as const,
  )
