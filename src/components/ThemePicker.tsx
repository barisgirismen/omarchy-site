import { searchable, t } from '@/i18n/site'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/icons'
import {
  OPEN_PICKER_EVENT,
  PICKER_STATE_EVENT,
  SITE_THEMES,
  switchTheme,
  paintFavicon,
  watchChrome,
  readTheme,
} from '@/lib/theme'
import { useIsNarrow } from '@/lib/use-media-query'
import { cn } from '@/lib/utils'

const previewSrc = (id: string) => `/assets/images/theme-previews/${id}.webp`

/**
 * Omarchy's picker, in its own pixels (shell/plugins/image-picker in
 * basecamp/omarchy): the theme in front is a 768 x 475 card, and the rest
 * are 108 x 432 slices either side of it, each overlapping the next by 30,
 * all leaning 28 at the top. Here it's all scaled to fit the window.
 */
const OS = {
  cardW: 768,
  cardH: 475,
  sliceW: 108,
  sliceH: 432,
  spacing: -30,
  skew: 28,
}

/** A slanted card's outline in its own box: its top edge `skew` right of
 *  its bottom, as Omarchy draws it. */
const slant = (w: number, h: number, skew: number) =>
  `${skew},0 ${w},0 ${w - skew},${h} 0,${h}`

/**
 * Omarchy's pointer scrubbing (ImagePickerModel.js): the first move in the
 * strip anchors the theme in front where the pointer is; from there each
 * step of the pointer, left or right, is one theme. The step is what fits
 * the themes either side between the anchor and 40 px in from that edge of
 * the window, between 32 and 96 px. Within 6 px of the boundary between two
 * themes, the one in front stays, so a hand's tremor never flips them.
 */
const SCRUB = { edge: 40, minPitch: 32, maxPitch: 96, hysteresis: 6 }

type ScrubAnchor = {
  x: number
  pos: number
  leftPitch: number
  rightPitch: number
}

function scrubAnchor(
  count: number,
  pos: number,
  x: number,
  width: number,
): ScrubAnchor {
  const pitch = (room: number, themes: number) =>
    themes > 0
      ? Math.max(SCRUB.minPitch, Math.min(SCRUB.maxPitch, room / themes))
      : SCRUB.maxPitch
  return {
    x,
    pos,
    leftPitch: pitch(Math.max(0, x - SCRUB.edge), pos),
    rightPitch: pitch(Math.max(0, width - SCRUB.edge - x), count - 1 - pos),
  }
}

function scrubPosition(
  count: number,
  pos: number,
  anchor: ScrubAnchor,
  x: number,
) {
  const centerOf = (at: number) =>
    at >= anchor.pos
      ? anchor.x + (at - anchor.pos) * anchor.rightPitch
      : anchor.x - (anchor.pos - at) * anchor.leftPitch
  const left = pos > 0 ? (centerOf(pos - 1) + centerOf(pos)) / 2 : -Infinity
  const right =
    pos < count - 1 ? (centerOf(pos) + centerOf(pos + 1)) / 2 : Infinity
  if (x >= left - SCRUB.hysteresis && x <= right + SCRUB.hysteresis) return pos
  const raw =
    x >= anchor.x
      ? anchor.pos + Math.round((x - anchor.x) / anchor.rightPitch)
      : anchor.pos - Math.round((anchor.x - x) / anchor.leftPitch)
  return Math.max(0, Math.min(count - 1, raw))
}

/** True while the keystroke belongs to a field the reader is typing into. */
const isTyping = (target: EventTarget | null) => {
  const el = target as HTMLElement | null
  if (!el?.tagName) return false
  return (
    el.tagName === 'INPUT' ||
    el.tagName === 'TEXTAREA' ||
    el.tagName === 'SELECT' ||
    el.isContentEditable
  )
}

type SiteTheme = (typeof SITE_THEMES)[number]

/**
 * The themes a filter finds, as Omarchy's own picker finds them: the filter
 * anywhere in the name or the id, ignoring case, and here accents too, so
 * "rose" finds Rosé Pine. In the deck's order, which is the list's.
 */
const themesMatching = (filter: string) => {
  const needle = searchable(filter)
  if (!needle) return SITE_THEMES
  return SITE_THEMES.filter(
    (theme) =>
      searchable(theme.name).includes(needle) || theme.id.includes(needle),
  )
}

/** The filter without its last word, for Ctrl+Backspace. */
const dropWord = (filter: string) => filter.replace(/\S*\s*$/, '')

export function ThemePicker() {
  const portrait = useIsNarrow()
  const [open, setOpen] = useState(false)
  // Mounted while it's on screen or fading out; shown while it's open, which
  // the fade and scale transition to and from - the way search opens.
  const [mounted, setMounted] = useState(false)
  const [shown, setShown] = useState(false)
  const leaving = useRef(0)
  const [selected, setSelected] = useState(SITE_THEMES[0].id)
  /** Typed while the picker is open, as in Omarchy: no field, just keys. */
  const [filter, setFilter] = useState('')
  const themes = useMemo(() => themesMatching(filter), [filter])
  const at = themes.findIndex((theme) => theme.id === selected)
  const dialogRef = useRef<HTMLDivElement>(null)
  const restoreFocus = useRef<HTMLElement | null>(null)
  /** Whether the trigger was wearing a focus ring when it opened the picker. */
  const restoreRing = useRef(false)
  const selectedRef = useRef(selected)
  const filterRef = useRef(filter)

  const select = useCallback((id: string) => {
    selectedRef.current = id
    setSelected(id)
  }, [])

  // The theme in front stays while the filter still finds it; otherwise the
  // first theme it finds comes forward, the way Omarchy's picker does it.
  const refilter = useCallback(
    (next: string) => {
      filterRef.current = next
      setFilter(next)
      const found = themesMatching(next)
      if (found.length && !found.some((t) => t.id === selectedRef.current))
        select(found[0].id)
    },
    [select],
  )

  const openPicker = useCallback(() => {
    const current = readTheme()
    refilter('')
    select(
      SITE_THEMES.some((t) => t.id === current) ? current : SITE_THEMES[0].id,
    )
    const trigger = document.activeElement as HTMLElement | null
    restoreFocus.current = trigger
    restoreRing.current = trigger?.matches(':focus-visible') ?? false
    window.clearTimeout(leaving.current)
    setMounted(true)
    setOpen(true)
  }, [])

  /** Close, fading out; or at once, for the theme wipe (see choose). */
  const close = useCallback((now = false) => {
    setOpen(false)
    setShown(false)
    window.clearTimeout(leaving.current)
    if (now) setMounted(false)
    // Unmounted once the 150 ms fade out is over.
    else leaving.current = window.setTimeout(() => setMounted(false), 150)
    // Restore focus and the trigger's original focus-visible state.
    restoreFocus.current?.focus({
      focusVisible: restoreRing.current,
      preventScroll: true,
    })
  }, [])

  /** Where a finger went down, and how far it has travelled since. */
  const swipe = useRef({ id: -1, from: 0, moved: 0 })

  /** The window's size, which the strip is scaled to. */
  const [view, setView] = useState({ w: 1280, h: 800 })
  /** The strip's band across the whole window, where the pointer scrubs. */
  const band = useRef<HTMLDivElement>(null)
  /** Set by the first move in the band, as in Omarchy; null until then,
   *  and again once the pointer leaves the band or a key takes over. */
  const anchor = useRef<ScrubAnchor | null>(null)
  const [scrubbing, setScrubbing] = useState(false)
  /** Where the pointer was first seen since opening: the picker opening
   *  under a resting pointer is not the pointer moving. */
  const rest = useRef<{ x: number; y: number } | null>(null)
  const disarm = useCallback(() => {
    anchor.current = null
    rest.current = null
    setScrubbing(false)
  }, [])

  /** Steps through the themes the filter finds, wrapping at either end. */
  const step = useCallback(
    (delta: number) => {
      const found = themesMatching(filterRef.current)
      if (!found.length) return
      const from = Math.max(
        0,
        found.findIndex((t) => t.id === selectedRef.current),
      )
      select(found[(from + delta + found.length) % found.length].id)
    },
    [select],
  )

  const choose = useCallback(() => {
    const next = themesMatching(filterRef.current).find(
      (t) => t.id === selectedRef.current,
    )
    // Nothing found, nothing to take: Enter just closes, as in Omarchy.
    if (!next || next.id === readTheme()) {
      close()
      return
    }
    // The picker has a name in the wipe (see theme-transition.css), so it
    // has to be gone before the browser takes its second snapshot: a named
    // element that disappears mid-transition makes the browser drop the
    // whole wipe. Hence the flush, rather than letting React close it on
    // its own schedule a frame later.
    switchTheme(next.id, () => flushSync(() => close(true)), { frosted: true })
  }, [close])

  // The entry point is T. Omarchy's own chord still works for anyone not on
  // Omarchy, but on Omarchy itself Hyprland binds it at the compositor and
  // consumes it before the browser sees a thing, so the one audience most
  // likely to try it is the one audience it can never reach.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const chord =
        event.code === 'Space' &&
        event.metaKey &&
        event.ctrlKey &&
        event.shiftKey
      // A bare T only: leave Cmd/Ctrl/Alt combinations to the browser, and
      // never fire while someone is typing, or searching the plugin
      // directory for a theme would open the picker on the first letter.
      const plainT =
        event.key.toLowerCase() === 't' &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !isTyping(event.target)
      if (!chord && !plainT) return
      // Open, a T is a letter of the filter (see the picker's own keys).
      if (open && !chord) return
      event.preventDefault()
      if (open) close()
      else openPicker()
    }
    window.addEventListener('keydown', onKey)
    const onOpenRequest = () => openPicker()
    window.addEventListener(OPEN_PICKER_EVENT, onOpenRequest)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener(OPEN_PICKER_EVENT, onOpenRequest)
    }
  }, [open, openPicker, close])

  // The stored theme is stamped before first paint by a script in <head>,
  // which never goes through applyTheme, so the tab icon needs painting
  // once on arrival as well as on every later change.
  useEffect(() => {
    paintFavicon()
    return watchChrome()
  }, [])

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent(PICKER_STATE_EVENT, { detail: { open } }),
    )
  }, [open])

  // Decode only the visible previews and their neighbors before opening the picker.
  const warmed = useRef(new Set<string>())
  const warmAround = useCallback((list: readonly SiteTheme[], at: number) => {
    if (!list.length) return
    for (let d = -2; d <= 2; d++) {
      const theme = list[(at + d + list.length * 3) % list.length]
      if (warmed.current.has(theme.id)) continue
      warmed.current.add(theme.id)
      const img = new Image()
      img.fetchPriority = 'low'
      img.decoding = 'async'
      img.src = previewSrc(theme.id)
      // Not every browser has decode(), whatever lib.dom promises.
      img.decode?.().catch(() => {})
    }
  }, [])
  // Fetch the previews around the current theme once someone heads for the
  // navbar, where the picker opens from (the pointer over it, or focus in
  // it, as the phone menu opens), rather than on every page anyone visits:
  // that was some 800 KB of pictures for visitors who never open it.
  useEffect(() => {
    const header = document.querySelector('header')
    if (!header) return
    const warm = () => {
      const current = SITE_THEMES.findIndex((t) => t.id === readTheme())
      warmAround(SITE_THEMES, current >= 0 ? current : 0)
    }
    header.addEventListener('pointerover', warm, { once: true })
    header.addEventListener('focusin', warm, { once: true })
    return () => {
      header.removeEventListener('pointerover', warm)
      header.removeEventListener('focusin', warm)
    }
  }, [warmAround])
  useEffect(() => {
    if (open) warmAround(themes, Math.max(0, at))
  }, [open, themes, at, warmAround])

  useEffect(() => {
    if (!open) return
    dialogRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing) return
      const typed = filterRef.current
      // IE/embedded WebViews deliver the legacy names, so accept both.
      if (event.key === 'ArrowLeft' || event.key === 'Left') {
        event.preventDefault()
        disarm()
        step(-1)
      } else if (event.key === 'ArrowRight' || event.key === 'Right') {
        event.preventDefault()
        disarm()
        step(1)
      } else if (event.key === 'Enter') {
        event.preventDefault()
        choose()
      } else if (event.key === 'Escape') {
        // A first Escape clears the filter; the next one closes.
        event.preventDefault()
        if (typed) refilter('')
        else close()
      } else if (event.key === 'Backspace') {
        if (!typed) return
        event.preventDefault()
        disarm()
        refilter(
          event.ctrlKey || event.altKey || event.metaKey
            ? dropWord(typed)
            : typed.slice(0, -1),
        )
      } else if (event.ctrlKey && event.key.toLowerCase() === 'u') {
        if (!typed) return
        event.preventDefault()
        refilter('')
      } else if (
        event.key.length === 1 &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        (typed || event.key !== ' ')
      ) {
        // Any printable key filters the deck, as in Omarchy's picker.
        event.preventDefault()
        disarm()
        refilter(typed + event.key)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, step, close, choose, refilter, disarm])

  useEffect(() => {
    if (!mounted) return
    disarm()
    const measure = () =>
      setView({ w: window.innerWidth, h: window.innerHeight })
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [mounted, disarm])

  // In the frame after mounting, so the closed styles are painted first and
  // the open ones transition from them.
  useEffect(() => {
    if (!mounted) return
    const frame = requestAnimationFrame(() =>
      requestAnimationFrame(() => setShown(true)),
    )
    return () => cancelAnimationFrame(frame)
  }, [mounted])

  if (!mounted) return null

  const front = at >= 0 ? themes[at] : undefined

  // Omarchy's strip, scaled to the window: the card a touch over half its
  // width on a desktop, taller than wide on a phone, as the deck was.
  const cardW = Math.round(
    portrait
      ? Math.min(view.w * 0.68, 736)
      : Math.min(
          OS.cardW,
          view.w * 0.62,
          (view.h * 0.56 * OS.cardW) / OS.cardH,
        ),
  )
  const cardH = Math.round(
    portrait ? (cardW * 5) / 4 : (cardW * OS.cardH) / OS.cardW,
  )
  const kx = cardW / OS.cardW
  const ky = cardH / OS.cardH
  const sliceW = Math.round(OS.sliceW * kx)
  const sliceH = Math.round(OS.sliceH * ky)
  const spacing = Math.round(OS.spacing * kx)
  const skew = Math.round(OS.skew * ky)
  const pitch = sliceW + spacing
  const cardX = Math.round((view.w - cardW) / 2)
  // As many slices as the window shows either side, and one more.
  const reach = Math.min(16, Math.ceil((view.w - cardW) / (2 * pitch)) + 1)

  /** The pointer moved over the dialog: in the strip's band, it scrubs. */
  const scrub = (x: number, y: number) => {
    const el = band.current
    if (!el || !shown) return
    const box = el.getBoundingClientRect()
    if (y < box.top || y > box.bottom) {
      if (anchor.current) {
        anchor.current = null
        setScrubbing(false)
      }
      return
    }
    if (!rest.current) {
      rest.current = { x, y }
      return
    }
    if (
      !anchor.current &&
      Math.hypot(x - rest.current.x, y - rest.current.y) < 3
    )
      return
    const found = themesMatching(filterRef.current)
    const pos = found.findIndex((t) => t.id === selectedRef.current)
    if (pos < 0) return
    if (!anchor.current) {
      anchor.current = scrubAnchor(found.length, pos, x, box.width)
      setScrubbing(true)
    }
    const next = scrubPosition(found.length, pos, anchor.current, x)
    if (next !== pos) select(found[next].id)
  }

  return (
    <>
      {/* The dimmer and the deck open and close as one, as search does:
          the same curve, 200 ms in and 150 ms out, and still for reduced
          motion. */}
      <div
        aria-hidden="true"
        data-open={shown ? '' : undefined}
        className="fixed inset-0 z-(--z-modal) isolate bg-black/55 opacity-0 transition-opacity duration-150 ease-[cubic-bezier(0.32,0.72,0,1)] supports-backdrop-filter:backdrop-blur-xs data-open:opacity-100 data-open:duration-200 motion-reduce:transition-none"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={t('Theme picker')}
        tabIndex={-1}
        // Swipe walks the deck. Touch only: a mouse drag across the dimmer is
        // how someone closes this, and stepping the cards instead would be a
        // surprise. A swipe that has travelled is not a tap, so the click it
        // ends with is swallowed rather than allowed to take a theme and close.
        onPointerDown={(event) => {
          if (event.pointerType !== 'touch') return
          swipe.current = { id: event.pointerId, from: event.clientX, moved: 0 }
        }}
        onPointerMove={(event) => {
          if (event.pointerType !== 'touch') scrub(event.clientX, event.clientY)
          const drag = swipe.current
          if (event.pointerId !== drag.id) return
          drag.moved = event.clientX - drag.from
        }}
        onPointerLeave={() => {
          anchor.current = null
          setScrubbing(false)
        }}
        onPointerUp={(event) => {
          const drag = swipe.current
          if (event.pointerId !== drag.id) return
          swipe.current = { ...drag, id: -1 }
          if (Math.abs(drag.moved) > 44) step(drag.moved < 0 ? 1 : -1)
        }}
        onClickCapture={(event) => {
          if (Math.abs(swipe.current.moved) <= 44) return
          swipe.current.moved = 0
          event.preventDefault()
          event.stopPropagation()
        }}
        // Disable native panning so it cannot cancel the deck's pointer gesture.
        data-open={shown ? '' : undefined}
        className={cn(
          'fixed inset-0 z-(--z-modal) flex touch-none flex-col items-center justify-center opacity-0 outline-none scale-[0.97] transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.32,0.72,0,1)] data-open:scale-100 data-open:opacity-100 data-open:duration-200 motion-reduce:transition-none',
          !shown && 'pointer-events-none',
        )}
        // Its own layer in the theme wipe (see theme-transition.css): kept out
        // of the page's snapshot so the page can be frosted as it is on
        // screen while the cards stay sharp, and both open along the slit.
        style={{ viewTransitionName: 'theme-picker' }}
      >
        {/* A click on the dimmer closes the picker. The dimmer itself is
          drawn above, outside the dialog; this is only its click target. */}
        <div
          aria-hidden="true"
          onClick={() => close()}
          className="absolute inset-0"
        />

        {/* The strip, across the whole window. The theme in front is a card
            and the rest are slices either side of it, Omarchy's way: in
            reading order, starting at the first theme and ending at the
            last rather than wrapping, the slices dimmed and the card
            outlined in the brand color. Nothing animates between them, as
            in Omarchy: the pointer and the keys move it at once. */}
        <div
          ref={band}
          className="pointer-events-none relative w-full"
          style={{ height: cardH }}
        >
          {at >= 0
            ? Array.from({ length: reach * 2 + 1 }, (_, n) => {
                const offset = n - reach
                const theme = themes[at + offset]
                if (!theme) return null
                const isFront = offset === 0
                const w = isFront ? cardW : sliceW
                const h = isFront ? cardH : sliceH
                const x = isFront
                  ? cardX
                  : offset < 0
                    ? cardX + offset * pitch
                    : cardX + cardW + spacing + (offset - 1) * pitch
                return (
                  <div
                    key={theme.id}
                    aria-hidden={!isFront}
                    className="absolute"
                    style={{
                      left: x,
                      top: (cardH - h) / 2,
                      width: w,
                      height: h,
                      zIndex: isFront ? 100 : 50 - Math.abs(offset),
                    }}
                  >
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label={
                        isFront ? `Use ${theme.name}` : `Show ${theme.name}`
                      }
                      onClick={() => (isFront ? choose() : select(theme.id))}
                      className="pointer-events-auto absolute inset-0 cursor-pointer bg-bg"
                      style={{
                        clipPath: `polygon(${skew}px 0, 100% 0, calc(100% - ${skew}px) 100%, 0 100%)`,
                      }}
                    >
                      <img
                        src={previewSrc(theme.id)}
                        alt={`${theme.name} theme preview`}
                        width={1800}
                        height={1012}
                        draggable={false}
                        // Retry an image failure once with a cache-buster.
                        onError={(event) => {
                          const img = event.currentTarget
                          if (img.dataset.retried) return
                          img.dataset.retried = ''
                          window.setTimeout(() => {
                            img.src = `${previewSrc(theme.id)}?retry`
                          }, 1000)
                        }}
                        className="size-full select-none object-cover"
                      />
                      {isFront ? null : (
                        // Omarchy's dim: the page's background, 42% over it.
                        <span
                          aria-hidden="true"
                          className="absolute inset-0"
                          style={{
                            background:
                              'color-mix(in srgb, var(--t-bg) 42%, transparent)',
                          }}
                        />
                      )}
                    </button>
                    <svg
                      aria-hidden="true"
                      width={w}
                      height={h}
                      className="pointer-events-none absolute inset-0 overflow-visible"
                    >
                      <polygon
                        points={slant(w, h, skew)}
                        fill="none"
                        stroke={
                          isFront ? 'var(--t-brand)' : 'var(--t-border-strong)'
                        }
                        strokeWidth={isFront ? 3 : 1}
                        strokeLinejoin="miter"
                      />
                    </svg>
                  </div>
                )
              })
            : null}
          {/* Once the pointer is scrubbing, the whole band is one target, as
              in Omarchy: a click anywhere along it takes the theme in front. */}
          <div
            aria-hidden="true"
            onClick={choose}
            className={cn(
              'absolute inset-0 z-[200] cursor-pointer',
              scrubbing ? 'pointer-events-auto' : 'pointer-events-none',
            )}
          />
        </div>

        {front ? (
          <button
            type="button"
            tabIndex={-1}
            aria-label={`Use ${front.name}`}
            onClick={choose}
            className={cn(
              'relative mt-1.5 cursor-pointer px-4 py-3.5 text-center transition-[filter] duration-150 ease-out hover:brightness-125',
            )}
          >
            <span
              data-theme={front.id}
              className="block font-sans text-2xl font-semibold tracking-tight"
              style={{
                color: front.light ? 'var(--t-bg)' : 'var(--t-text)',
                WebkitTextStroke: front.light
                  ? '2px var(--t-text)'
                  : '2px var(--t-bg)',
                paintOrder: 'stroke fill',
              }}
            >
              {front.name}
            </span>
          </button>
        ) : (
          <p
            className="relative mt-1.5 px-4 py-3.5 text-center font-sans text-2xl font-semibold tracking-tight text-text-muted"
            style={{
              WebkitTextStroke: '2px var(--color-bg)',
              paintOrder: 'stroke fill',
            }}
          >
            {t('No matches')}
          </p>
        )}

        {/* What's been typed, under the name as in Omarchy's picker. Its line
            is held while empty, so the deck doesn't move as you start. */}
        <p
          aria-live="polite"
          className={cn(
            'relative flex h-7 items-center',
            !filter && 'invisible',
          )}
        >
          <span className="border border-border-subtle bg-bg px-2 py-0.5 font-mono text-sm whitespace-pre text-text">
            {filter}
          </span>
        </p>

        <button
          type="button"
          aria-label={t('Previous theme')}
          onClick={(e) => {
            e.stopPropagation()
            step(-1)
          }}
          className={cn(
            'absolute left-3 top-1/2 flex size-11 cursor-pointer -translate-y-1/2 items-center justify-center border border-border-subtle bg-bg text-text transition-colors duration-150 ease-out hover:bg-surface-2 z-[300] sm:left-6 pointer-fine:hidden',
            themes.length < 2 && 'invisible',
          )}
        >
          <ChevronLeftIcon className="size-5" />
        </button>
        <button
          type="button"
          aria-label={t('Next theme')}
          onClick={(e) => {
            e.stopPropagation()
            step(1)
          }}
          className={cn(
            'absolute right-3 top-1/2 flex size-11 cursor-pointer -translate-y-1/2 items-center justify-center border border-border-subtle bg-bg text-text transition-colors duration-150 ease-out hover:bg-surface-2 z-[300] sm:right-6 pointer-fine:hidden',
            themes.length < 2 && 'invisible',
          )}
        >
          <ChevronRightIcon className="size-5" />
        </button>
      </div>
    </>
  )
}
